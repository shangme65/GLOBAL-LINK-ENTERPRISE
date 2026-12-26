import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ticketSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(4000),
});

async function createLiveTicket(input: {
  subject: string;
  description: string;
  userId: string;
  email?: string | null;
}) {
  const baseUrl = process.env.SUPPORT_API_BASE_URL?.trim();
  const token = process.env.SUPPORT_API_TOKEN?.trim();
  if (!baseUrl || !token) {
    throw new Error(
      "Live support integration requires SUPPORT_API_BASE_URL and SUPPORT_API_TOKEN"
    );
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/tickets`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Support API failed (${response.status})${text ? `: ${text.slice(0, 300)}` : ""}`
    );
  }

  const payload = text ? JSON.parse(text) : {};
  return payload.ticketId ? String(payload.ticketId) : null;
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tickets = await prisma.supportTicket.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ tickets });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = ticketSchema.parse(await request.json());
    const providerTicketId = await createLiveTicket({
      ...body,
      userId: session.user.id,
      email: session.user.email,
    });
    const ticket = await prisma.supportTicket.create({
      data: {
        ...body,
        userId: session.user.id,
        providerTicketId,
      },
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid support ticket", issues: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create support ticket",
      },
      { status: 503 }
    );
  }
}
