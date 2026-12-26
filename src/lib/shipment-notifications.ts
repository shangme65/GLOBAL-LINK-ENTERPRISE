import { sendPush, sendSms } from "@/lib/notification-providers";
import { prisma } from "@/lib/prisma";

type NotificationUser = {
  id: string;
  phone?: string | null;
  smsEnabled: boolean;
  pushEnabled: boolean;
  pushSubscriptions: Array<{
    endpoint: string;
    p256dh: string;
    auth: string;
  }>;
};

export async function sendLiveShipmentNotifications(
  user: NotificationUser,
  trackingNumber: string,
  status: string
) {
  const message = `Shipment ${trackingNumber} is now ${status.replace("-", " ")}.`;
  const jobs: Promise<unknown>[] = [];

  if (user.smsEnabled && user.phone) {
    jobs.push(
      (async () => {
        const delivery = await prisma.notificationDelivery.create({
          data: {
            userId: user.id,
            channel: "sms",
            subject: "Shipment status update",
            body: message,
          },
        });
        try {
          await sendSms(user.phone!, message);
          await prisma.notificationDelivery.update({
            where: { id: delivery.id },
            data: { status: "delivered", attempts: 1, lastError: null },
          });
        } catch (error) {
          await prisma.notificationDelivery.update({
            where: { id: delivery.id },
            data: {
              status: "failed",
              attempts: 1,
              lastError:
                error instanceof Error ? error.message : "SMS delivery failed",
            },
          });
          throw error;
        }
      })()
    );
  }

  if (user.pushEnabled) {
    for (const subscription of user.pushSubscriptions) {
      jobs.push(
          (async () => {
            const delivery = await prisma.notificationDelivery.create({
              data: {
                userId: user.id,
                channel: "push",
                subject: "Shipment status update",
                body: message,
            },
            });
            try {
              await sendPush(
                {
                  endpoint: subscription.endpoint,
                  keys: {
                    p256dh: subscription.p256dh,
                    auth: subscription.auth,
                  },
                },
                {
                  title: "Shipment status update",
                  body: message,
                  url: "/dashboard/shipments",
                }
              );
              await prisma.notificationDelivery.update({
                where: { id: delivery.id },
                data: { status: "delivered", attempts: 1, lastError: null },
              });
            } catch (error) {
              await prisma.notificationDelivery.update({
                where: { id: delivery.id },
                data: {
                  status: "failed",
                  attempts: 1,
                  lastError:
                    error instanceof Error ? error.message : "Push delivery failed",
                },
              });
              throw error;
          }
          })()
      );
    }
  }

  const results = await Promise.allSettled(jobs);
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("Shipment notification delivery failed:", result.reason);
    }
  }
}
