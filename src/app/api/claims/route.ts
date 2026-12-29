import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { claimSchema } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { isManager } from "@/lib/roles";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const claims = await prisma.claim.findMany({
      where:
        isManager(session.user.role)
          ? {}
          : { userId: session.user.id },
      include: {
        shipment: {
          select: {
            trackingNumber: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ claims });
  } catch (error) {
    console.error("Failed to fetch claims:", error);
    return NextResponse.json(
      { error: "Failed to fetch claims" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = claimSchema.parse(await request.json());
    const shipment = await prisma.shipment.findUnique({
      where: { id: body.shipmentId },
    });

    if (!shipment) {
      return NextResponse.json(
        { error: "Shipment not found" },
        { status: 404 }
      );
    }

    if (
      !isManager(session.user.role) &&
      shipment.userId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const claim = await prisma.claim.create({
      data: {
        shipmentId: shipment.id,
        userId: session.user.id,
        type: body.type,
        description: body.description,
      },
    });

    return NextResponse.json({ claim }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid claim",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    console.error("Failed to submit claim:", error);
    return NextResponse.json(
      { error: "Failed to submit claim" },
      { status: 500 }
    );
  }
}
