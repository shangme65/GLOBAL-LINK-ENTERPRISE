import { createHmac } from "crypto";
import { prisma } from "@/lib/prisma";

export async function dispatchWebhook(
  userId: string,
  event: "shipment.updated" | "payment.paid",
  payload: Record<string, unknown>
) {
  const subscriptions = await prisma.webhookSubscription.findMany({
    where: {
      userId,
      active: true,
      events: { has: event },
    },
  });

  await Promise.all(
    subscriptions.map(async (subscription) => {
      const body = JSON.stringify({
        event,
        data: payload,
        createdAt: new Date().toISOString(),
      });
      const signature = createHmac("sha256", subscription.secret)
        .update(body)
        .digest("hex");

      try {
        await fetch(subscription.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Global-Link-Signature": signature,
          },
          body,
        });
      } catch (error) {
        console.error("Failed to dispatch webhook:", error);
      }
    })
  );
}
