import { createHmac } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function retryWebhookDispatch(
  dispatch: () => Promise<Response>,
  attempts = 3
) {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await dispatch();
      if (response.ok) return response;
      lastError = new Error(`Webhook returned status ${response.status}`);
    } catch (error) {
      lastError = error;
    }

    if (attempt < attempts) {
      await new Promise((resolve) =>
        setTimeout(resolve, 100 * 2 ** (attempt - 1))
      );
    }
  }

  throw lastError;
}

export async function retryWebhookDispatchDetailed(
  dispatch: () => Promise<Response>,
  attempts = 3
) {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await dispatch();
      if (response.ok) return { response, attempts: attempt };
      lastError = new Error(`Webhook returned status ${response.status}`);
    } catch (error) {
      lastError = error;
    }

    if (attempt < attempts) {
      await new Promise((resolve) =>
        setTimeout(resolve, 100 * 2 ** (attempt - 1))
      );
    }
  }

  throw { error: lastError, attempts };
}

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

      const delivery = await prisma.webhookDelivery.create({
        data: {
          subscriptionId: subscription.id,
          userId,
          event,
          payload: payload as Prisma.InputJsonValue,
          body,
          signature,
          status: "pending",
        },
      });

      try {
        const result = await retryWebhookDispatchDetailed(() =>
          fetch(subscription.url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Global-Link-Signature": signature,
            },
            body,
          })
        );
        await prisma.webhookDelivery.update({
          where: { id: delivery.id },
          data: { status: "delivered", attempts: result.attempts, lastError: null },
        });
      } catch (failure) {
        const error =
          typeof failure === "object" &&
          failure !== null &&
          "error" in failure
            ? (failure as { error: unknown }).error
            : failure;
        const attempts =
          typeof failure === "object" &&
          failure !== null &&
          "attempts" in failure
            ? Number((failure as { attempts: number }).attempts)
            : 3;
        const message =
          error instanceof Error ? error.message : "Webhook delivery failed";
        await prisma.webhookDelivery.update({
          where: { id: delivery.id },
          data: { status: "dead-letter", attempts, lastError: message },
        });
        console.error("Failed to dispatch webhook:", error);
      }
    })
  );
}
