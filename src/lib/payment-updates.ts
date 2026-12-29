import type { Payment } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getProviderPayment,
  resolvePaymentUpdate,
  type ProviderPayment,
} from "@/lib/payments";
import { dispatchWebhook } from "@/lib/webhooks";

export async function applyPaymentUpdate(
  payment: Payment,
  provider: ProviderPayment
) {
  const change = resolvePaymentUpdate(payment, provider);
  if (!change) {
    if (
      provider.payment_status === "finished" &&
      payment.providerPaymentId !== provider.payment_id
    ) {
      console.error(
        `Payment ${payment.id} received a second completed payment: ${provider.payment_id}`
      );
    }
    return null;
  }

  const updated = await prisma.payment.updateMany({
    where: { id: payment.id, status: payment.status },
    data: change,
  });
  if (updated.count === 0) {
    // Another update won the race. Failing makes the provider retry.
    throw new Error(`Payment ${payment.id} changed while being updated`);
  }

  if (change.status === "paid") {
    await dispatchWebhook(payment.userId, "payment.paid", {
      shipmentId: payment.shipmentId,
      amount: payment.amount,
      currency: payment.currency,
    });
  }
  return change;
}

const openPayments = {
  provider: "nowpayments",
  providerPaymentId: { not: null },
  status: { notIn: ["paid", "review"] },
};

/** Compare unfinished payments with the provider, optionally applying changes. */
export async function reconcilePayments(apply: boolean) {
  const payments = await prisma.payment.findMany({
    where: openPayments,
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  const differences: Array<{
    payment: Payment;
    change?: { status: string; providerPaymentId: string };
    error?: string;
  }> = [];

  for (const payment of payments) {
    if (!payment.providerPaymentId) continue;
    try {
      const provider = await getProviderPayment(payment.providerPaymentId);
      const change = apply
        ? await applyPaymentUpdate(payment, provider)
        : resolvePaymentUpdate(payment, provider);
      if (change) differences.push({ payment, change });
    } catch (error) {
      differences.push({
        payment,
        error: error instanceof Error ? error.message : "Payment lookup failed",
      });
    }
  }
  return differences;
}
