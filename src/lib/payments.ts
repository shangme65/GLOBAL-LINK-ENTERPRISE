import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";

export const checkoutSchema = z.object({
  shipmentId: z.string().cuid(),
});

export const claimSchema = z.object({
  shipmentId: z.string().cuid(),
  type: z.enum(["damaged", "lost", "delayed", "other"]),
  description: z.string().trim().min(10).max(2000),
});

export const PAYMENT_PROVIDER = "nowpayments";

// Statuses in which the customer may start a (new) checkout.
export const PAYABLE_STATUSES = ["pending", "expired", "failed"];

export class PaymentConfigurationError extends Error {}

const providerPaymentSchema = z.object({
  payment_id: z.coerce.string().min(1),
  payment_status: z.string(),
  price_amount: z.coerce.number(),
  price_currency: z.string(),
  order_id: z.coerce.string().nullish(),
  invoice_id: z.coerce.string().nullish(),
});

export type ProviderPayment = z.infer<typeof providerPaymentSchema>;

export function parseProviderPayment(payload: unknown) {
  return providerPaymentSchema.parse(payload);
}

async function providerRequest(path: string, init?: { body: object }) {
  const apiKey = process.env.NOWPAYMENTS_API_KEY?.trim();
  if (!apiKey) {
    throw new PaymentConfigurationError("NOWPAYMENTS_API_KEY is not configured");
  }

  const baseUrl =
    process.env.NOWPAYMENTS_SANDBOX?.trim() === "true"
      ? "https://api-sandbox.nowpayments.io/v1"
      : "https://api.nowpayments.io/v1";
  const response = await fetch(`${baseUrl}${path}`, {
    method: init ? "POST" : "GET",
    headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
    body: init ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(
      `NOWPayments ${path} failed (${response.status}): ${(await response.text()).slice(0, 300)}`
    );
  }
  return response.json();
}

export async function createInvoice(input: {
  shipmentId: string;
  description: string;
  amountCents: number;
  appUrl: string;
}) {
  const returnUrl = `${input.appUrl}/dashboard/shipments/${input.shipmentId}`;
  const invoice = await providerRequest("/invoice", {
    body: {
      price_amount: input.amountCents / 100,
      price_currency: "usd",
      order_id: input.shipmentId,
      order_description: input.description,
      ipn_callback_url: `${input.appUrl}/api/payments/webhooks`,
      success_url: `${returnUrl}?payment=success`,
      cancel_url: `${returnUrl}?payment=cancelled`,
    },
  });

  return z
    .object({ id: z.coerce.string().min(1), invoice_url: z.string().url() })
    .parse(invoice);
}

export async function getProviderPayment(providerPaymentId: string) {
  return parseProviderPayment(
    await providerRequest(`/payment/${encodeURIComponent(providerPaymentId)}`)
  );
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, item]) => [key, sortKeys(item)])
    );
  }
  return value;
}

// NOWPayments signs the JSON body with its keys sorted, using HMAC-SHA512.
export function verifyPaymentSignature(
  payload: unknown,
  signature: string | null,
  secret: string
) {
  if (!signature) return false;

  const expected = Buffer.from(
    createHmac("sha512", secret)
      .update(JSON.stringify(sortKeys(payload)))
      .digest("hex")
  );
  const received = Buffer.from(signature);
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

export type LocalPayment = {
  status: string;
  amount: number;
  checkoutSessionId: string | null;
  providerPaymentId: string | null;
};

/**
 * Decide how a provider update changes our payment, or null for no change.
 * Updates can arrive repeatedly, out of order, and for older invoices.
 */
export function resolvePaymentUpdate(
  local: LocalPayment,
  provider: ProviderPayment
): { status: string; providerPaymentId: string } | null {
  if (["paid", "review"].includes(local.status)) return null;

  const change = (status: string) =>
    status === local.status && provider.payment_id === local.providerPaymentId
      ? null
      : { status, providerPaymentId: provider.payment_id };
  const isCurrentInvoice =
    !provider.invoice_id || provider.invoice_id === local.checkoutSessionId;
  const isCurrentPayment =
    !local.providerPaymentId || local.providerPaymentId === provider.payment_id;

  switch (provider.payment_status) {
    case "finished": {
      // Paid against an old price: a person has to decide.
      const matches =
        provider.price_currency.toLowerCase() === "usd" &&
        Math.round(provider.price_amount * 100) === local.amount;
      return change(matches ? "paid" : "review");
    }
    case "confirming":
    case "confirmed":
    case "sending":
      return change("processing");
    case "partially_paid":
      return change("underpaid");
    case "waiting":
      // Remember the payment so reconciliation can look it up later.
      return isCurrentInvoice && !local.providerPaymentId
        ? change(local.status)
        : null;
    case "failed":
    case "expired":
      return isCurrentInvoice && isCurrentPayment
        ? change(provider.payment_status)
        : null;
    default:
      return null;
  }
}
