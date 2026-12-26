import Stripe from "stripe";
import { z } from "zod";
import { calculateShippingQuote, quoteSchema } from "@/lib/shipments";

export const checkoutSchema = z.object({
  shipmentId: z.string().cuid(),
});

export const claimSchema = z.object({
  shipmentId: z.string().cuid(),
  type: z.enum(["damaged", "lost", "delayed", "other"]),
  description: z.string().trim().min(10).max(2000),
});

export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }

  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

export function calculatePaymentAmount(input: {
  origin: string;
  destination: string;
  weight: number;
  dimensions: string;
  service: string;
  declaredValue: number;
  insuranceSelected?: boolean;
}) {
  const quoteInput = quoteSchema.parse({
    origin: input.origin,
    destination: input.destination,
    weight: input.weight,
    dimensions: input.dimensions,
    service: input.service === "express" ? "express" : "standard",
    declaredValue: input.declaredValue,
    insuranceSelected: input.insuranceSelected,
  });

  return Math.round(calculateShippingQuote(quoteInput).total * 100);
}

export function getPaymentStatus(status: string | null) {
  if (status === "complete") return "paid";
  if (status === "expired") return "expired";
  return "pending";
}
