import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateApiKey } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

const webhookSchema = z.object({
  url: z.string().url(),
  secret: z.string().min(16).max(255),
  events: z.array(z.enum(["shipment.updated", "payment.paid"])).min(1),
});

export async function POST(request: NextRequest) {
  const apiKey = await authenticateApiKey(request);

  if (!apiKey) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  try {
    const body = webhookSchema.parse(await request.json());
    const subscription = await prisma.webhookSubscription.create({
      data: {
        userId: apiKey.userId,
        url: body.url,
        secret: body.secret,
        events: body.events,
      },
    });

    return NextResponse.json({ data: subscription }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid webhook subscription",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    console.error("Failed to create webhook subscription:", error);
    return NextResponse.json(
      { error: "Failed to create webhook subscription" },
      { status: 500 }
    );
  }
}
