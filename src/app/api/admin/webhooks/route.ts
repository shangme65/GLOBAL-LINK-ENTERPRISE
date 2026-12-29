import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { STAFF_ROLES } from "@/lib/roles";
import { retryWebhookDispatchDetailed } from "@/lib/webhooks";

const retrySchema = z.object({
  id: z.string().cuid(),
});

export async function GET() {
  const authorization = await requireStaffRole(STAFF_ROLES);
  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  const deliveries = await prisma.webhookDelivery.findMany({
    include: { subscription: { select: { url: true, active: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ deliveries });
}

export async function POST(request: Request) {
  const authorization = await requireStaffRole(STAFF_ROLES);
  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const body = retrySchema.parse(await request.json());
    const delivery = await prisma.webhookDelivery.findUnique({
      where: { id: body.id },
      include: { subscription: true },
    });

    if (!delivery) {
      return NextResponse.json({ error: "Webhook delivery not found" }, { status: 404 });
    }

    try {
      const result = await retryWebhookDispatchDetailed(() =>
        fetch(delivery.subscription.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Global-Link-Signature": delivery.signature,
          },
          body: delivery.body,
        })
      );
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: "delivered",
          attempts: delivery.attempts + result.attempts,
          lastError: null,
        },
      });
      return NextResponse.json({ success: true });
    } catch (failure) {
      const error =
        typeof failure === "object" &&
        failure !== null &&
        "error" in failure
          ? (failure as { error: unknown }).error
          : failure;
      const message =
        error instanceof Error ? error.message : "Webhook retry failed";
      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: { status: "dead-letter", lastError: message },
      });
      return NextResponse.json({ error: message }, { status: 502 });
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid retry request", issues: error.issues },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Failed to retry webhook" }, { status: 500 });
  }
}
