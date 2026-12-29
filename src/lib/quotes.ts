import { createHash, createHmac, timingSafeEqual } from "crypto";
import type { z } from "zod";
import { getLiveRateMode, getLiveRates, QuoteError } from "@/lib/easyship";
import { prisma } from "@/lib/prisma";
import { withMargin } from "@/lib/pricing";
import {
  OWN_CARRIER,
  quoteSchema,
  shippingServices,
  type ShippingService,
} from "@/lib/shipments";

type QuoteInput = z.infer<typeof quoteSchema>;

type Price = {
  service: ShippingService;
  deliveryCents: number;
  estimatedDays: number;
};

const QUOTE_LIFETIME_MS = 30 * 60 * 1000;

async function getPrices(input: QuoteInput): Promise<Price[]> {
  if (getLiveRateMode() !== "off") {
    const rates = await getLiveRates(input);
    return rates.map(({ service, carrierCharge, estimatedDays }) => ({
      service,
      deliveryCents: withMargin(carrierCharge),
      estimatedDays,
    }));
  }

  // Until live prices are connected, use any prices set on /admin/pricing.
  const rules = await prisma.pricingRule.findMany({
    where: { carrier: OWN_CARRIER, active: true },
  });
  return shippingServices.flatMap((service) => {
    const rule = rules.find((item) => item.service === service);
    return rule
      ? [
          {
            service,
            deliveryCents: Math.round(
              (rule.baseRate + input.weight * rule.weightRate) * 100
            ),
            estimatedDays: service === "express" ? 2 : 5,
          },
        ]
      : [];
  });
}

export async function getQuotes(input: QuoteInput, userId: string) {
  const prices = await getPrices(input);
  if (prices.length === 0) {
    throw new QuoteError(
      "Pricing is not available yet. Please contact us.",
      503
    );
  }

  const insuranceCents = input.insuranceSelected
    ? Math.round(input.declaredValue)
    : 0; // 1% of the declared value, in cents

  return prices.map(({ service, deliveryCents, estimatedDays }) => {
    const totalCents = deliveryCents + insuranceCents;
    return {
      service,
      currency: "USD",
      delivery: deliveryCents / 100,
      insurance: insuranceCents / 100,
      total: totalCents / 100,
      estimatedDays,
      token: signQuote({ totalCents, estimatedDays }, service, input, userId),
    };
  });
}

// The token fixes the price a customer was shown, so it can't change (or be
// changed) between the quote and the payment.
function signature(
  payload: string,
  service: ShippingService,
  input: QuoteInput,
  userId: string
) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is required to sign quotes");
  const details = createHash("sha256")
    .update(JSON.stringify(quoteSchema.parse(input)))
    .digest("hex");
  return createHmac("sha256", secret)
    .update(["shipping-quote", payload, service, userId, details].join("|"))
    .digest("hex");
}

export function signQuote(
  price: { totalCents: number; estimatedDays: number },
  service: ShippingService,
  input: QuoteInput,
  userId: string,
  now = Date.now()
) {
  const payload = [
    price.totalCents,
    price.estimatedDays,
    now + QUOTE_LIFETIME_MS,
  ].join(".");
  return `${payload}.${signature(payload, service, input, userId)}`;
}

export function verifyQuote(
  quoteToken: string,
  service: ShippingService,
  input: QuoteInput,
  userId: string,
  now = Date.now()
) {
  const match = /^((\d+)\.(\d+)\.(\d+))\.([a-f0-9]{64})$/.exec(quoteToken);
  if (!match) return null;
  const [, payload, totalCents, estimatedDays, expiresAt, given] = match;
  const expected = signature(payload, service, input, userId);
  if (!timingSafeEqual(Buffer.from(given), Buffer.from(expected))) return null;
  if (Number(expiresAt) < now) return null;
  return {
    totalCents: Number(totalCents),
    estimatedDays: Number(estimatedDays),
  };
}
