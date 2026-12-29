import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  calculateShippingQuote,
  OWN_CARRIER,
  type quoteSchema,
} from "@/lib/shipments";

export class PricingUnavailableError extends Error {
  constructor() {
    super("Pricing for this service is not available yet. Please contact us.");
  }
}

export async function getQuote(input: z.infer<typeof quoteSchema>) {
  const rule = await prisma.pricingRule.findUnique({
    where: {
      carrier_service: { carrier: OWN_CARRIER, service: input.service },
    },
  });

  if (!rule?.active) throw new PricingUnavailableError();
  return calculateShippingQuote(input, rule);
}

export async function getAvailableServices() {
  const rules = await prisma.pricingRule.findMany({
    where: { carrier: OWN_CARRIER, active: true },
    select: { service: true, name: true },
    orderBy: { service: "asc" },
  });
  return rules;
}
