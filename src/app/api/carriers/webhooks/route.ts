import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyCarrierWebhook } from "@/lib/carriers";
import { prisma } from "@/lib/prisma";
import { canTransitionShipmentStatus } from "@/lib/shipments";
import { sendShipmentStatusEmail } from "@/lib/email";
import { sendLiveShipmentNotifications } from "@/lib/shipment-notifications";
import {
  getApiRequestId,
  reportApiError,
} from "@/lib/api-observability";

const webhookSchema = z.object({
  eventId: z.string().trim().min(1).max(255),
  trackingNumber: z.string().trim().min(1).max(255),
  status: z.enum(["pending", "in-transit", "delivered", "cancelled"]),
  location: z.string().trim().min(1).max(255),
  description: z.string().trim().min(1).max(1000),
});

export async function POST(request: Request) {
  const requestId = getApiRequestId(request);
  const rawBody = await request.text();
  const signature = request.headers.get("x-carrier-signature");

  if (!verifyCarrierWebhook(rawBody, signature)) {
    return NextResponse.json(
      { error: "Invalid webhook signature", requestId },
      { status: 401 }
    );
  }

  try {
    const body = webhookSchema.parse(JSON.parse(rawBody));
    const existing = await prisma.carrierWebhookEvent.findUnique({
      where: { eventId: body.eventId },
    });

    if (existing) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const shipment = await prisma.shipment.findUnique({
      where: { trackingNumber: body.trackingNumber },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            smsEnabled: true,
            pushEnabled: true,
            pushSubscriptions: {
              select: { endpoint: true, p256dh: true, auth: true },
            },
          },
        },
      },
    });

    if (!shipment) {
      return NextResponse.json(
        { error: "Shipment not found" },
        { status: 404 }
      );
    }

    if (
      !canTransitionShipmentStatus(shipment.status, body.status) &&
      shipment.status !== body.status
    ) {
      return NextResponse.json(
        { error: "Invalid shipment status transition" },
        { status: 409 }
      );
    }

    await prisma.$transaction([
      prisma.carrierWebhookEvent.create({ data: body }),
      prisma.shipment.update({
        where: { id: shipment.id },
        data: {
          status: body.status,
          actualDelivery:
            body.status === "delivered" ? new Date() : null,
        },
      }),
      prisma.trackingHistory.create({
        data: {
          shipmentId: shipment.id,
          status: body.status,
          location: body.location,
          description: body.description,
        },
      }),
      prisma.notification.create({
        data: {
          userId: shipment.userId,
          title: "Carrier tracking update",
          message: `${shipment.trackingNumber} is now ${body.status.replace("-", " ")}.`,
          type: body.status === "delivered" ? "success" : "info",
        },
      }),
    ]);

    await sendShipmentStatusEmail(
      shipment.user.email,
      shipment.trackingNumber,
      body.status,
      shipment.user.name
    );
    await sendLiveShipmentNotifications(
      shipment.user,
      shipment.trackingNumber,
      body.status
    );

    return NextResponse.json({ received: true });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Invalid JSON payload", requestId },
        { status: 400 }
      );
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid webhook payload",
          issues: error.issues,
          requestId,
        },
        { status: 400 }
      );
    }

    reportApiError(
      { requestId, route: "/api/carriers/webhooks", operation: "POST" },
      error
    );
    return NextResponse.json(
      { error: "Failed to process carrier webhook", requestId },
      { status: 500 }
    );
  }
}
