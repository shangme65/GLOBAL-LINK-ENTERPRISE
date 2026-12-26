import { NextRequest, NextResponse } from "next/server";
import { getCarrierProvider, LiveCarrierProvider } from "@/lib/carriers";
import { sendSms, sendPush } from "@/lib/notification-providers";
import { isShipmentStatus } from "@/lib/shipments";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  return Boolean(secret && request.headers.get("authorization") === `Bearer ${secret}`);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let trackingUpdates = 0;
  let notificationRetries = 0;
  let errors = 0;

  const shipments = await prisma.shipment.findMany({
    where: { status: { in: ["pending", "in-transit"] } },
    take: 100,
  });

  for (const shipment of shipments) {
    try {
      const provider = getCarrierProvider(shipment.carrier);
      if (!(provider instanceof LiveCarrierProvider) || !provider.reconcileStatus) {
        continue;
      }
      const providerStatus = await provider.reconcileStatus(
        shipment.trackingNumber
      );
      if (
        isShipmentStatus(providerStatus.status) &&
        providerStatus.status !== shipment.status
      ) {
        await prisma.$transaction([
          prisma.shipment.update({
            where: { id: shipment.id },
            data: {
              status: providerStatus.status,
              actualDelivery:
                providerStatus.status === "delivered" ? new Date() : shipment.actualDelivery,
            },
          }),
          prisma.trackingHistory.create({
            data: {
              shipmentId: shipment.id,
              status: providerStatus.status,
              location: providerStatus.location || shipment.origin,
              description:
                providerStatus.description ||
                "Status updated by tracking background job",
            },
          }),
        ]);
        trackingUpdates++;
      }
    } catch {
      errors++;
    }
  }

  const failed = await prisma.notificationDelivery.findMany({
    where: { status: "failed", attempts: { lt: 3 } },
    take: 100,
  });

  for (const delivery of failed) {
    try {
      if (delivery.channel === "sms") {
        const user = await prisma.user.findUnique({
          where: { id: delivery.userId },
          select: { phone: true, smsEnabled: true },
        });
        if (user?.smsEnabled && user.phone) {
          await sendSms(user.phone, delivery.body);
        } else {
          continue;
        }
      } else if (delivery.channel === "push") {
        continue;
      } else {
        continue;
      }

      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: {
          status: "delivered",
          attempts: delivery.attempts + 1,
          lastError: null,
        },
      });
      notificationRetries++;
    } catch (error) {
      await prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: {
          attempts: delivery.attempts + 1,
          lastError:
            error instanceof Error ? error.message : "Notification retry failed",
        },
      });
      errors++;
    }
  }

  return NextResponse.json({
    trackingUpdates,
    notificationRetries,
    errors,
  });
}
