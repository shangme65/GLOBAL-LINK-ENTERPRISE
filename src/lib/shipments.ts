import { z } from "zod";

export const shipmentStatuses = [
  "pending",
  "in-transit",
  "delivered",
  "cancelled",
] as const;

export type ShipmentStatus = (typeof shipmentStatuses)[number];

// Global Link delivers every shipment itself.
export const OWN_CARRIER = "global-link";

export const trackingNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^GL-\d{4}-[A-F0-9]{12}$/, "Enter a valid Global Link tracking number");

export const shipmentCreateSchema = z.object({
  origin: z.string().trim().min(1).max(255),
  destination: z.string().trim().min(1).max(255),
  weight: z.number().positive().finite(),
  dimensions: z.string().trim().min(1).max(255),
  description: z.string().trim().max(1000).optional(),
  estimatedDelivery: z.string().datetime().optional(),
  carrier: z.literal(OWN_CARRIER).default(OWN_CARRIER),
  service: z.enum(["standard", "express"]).default("standard"),
  declaredValue: z.number().nonnegative().finite().default(0),
  customsRequired: z.boolean().default(false),
  quantity: z.number().int().positive().default(1),
  insuranceSelected: z.boolean().default(false),
  customsDocuments: z.array(z.string().trim().min(1).max(255)).default([]),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(100),
  type: z.enum(["sender", "recipient"]),
  name: z.string().trim().min(1).max(100),
  company: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(50).optional(),
  line1: z.string().trim().min(1).max(255),
  line2: z.string().trim().max(255).optional(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().min(1).max(20),
  country: z.string().trim().min(2).max(100),
});

export function validateAddress(
  address: z.infer<typeof addressSchema>
) {
  const issues: string[] = [];

  if (!/[A-Za-z0-9]/.test(address.line1)) {
    issues.push("Street address must contain alphanumeric characters");
  }
  if (!/[A-Za-z0-9]/.test(address.postalCode)) {
    issues.push("Postal code must contain alphanumeric characters");
  }
  if (address.country.trim().length < 2) {
    issues.push("Country is required");
  }

  return { valid: issues.length === 0, issues };
}

export const quoteSchema = z.object({
  origin: z.string().trim().min(1).max(255),
  destination: z.string().trim().min(1).max(255),
  weight: z.number().positive().finite(),
  dimensions: z.string().trim().min(1).max(255),
  carrier: z.literal(OWN_CARRIER).default(OWN_CARRIER),
  service: z.enum(["standard", "express"]),
  declaredValue: z.number().nonnegative().finite().default(0),
  insuranceSelected: z.boolean().default(false),
});

export function calculateShippingQuote(
  input: z.infer<typeof quoteSchema>,
  rates: { baseRate: number; weightRate: number }
) {
  const toCents = (value: number) => Math.round(value * 100);
  const base = toCents(rates.baseRate);
  const weightCharge = toCents(input.weight * rates.weightRate);
  const insurance = input.insuranceSelected
    ? toCents(input.declaredValue * 0.01)
    : 0;

  return {
    currency: "USD",
    base: base / 100,
    weightCharge: weightCharge / 100,
    insurance: insurance / 100,
    total: (base + weightCharge + insurance) / 100,
    estimatedDays: input.service === "express" ? 2 : 5,
  };
}

export const shipmentStatusUpdateSchema = z.object({
  status: z.enum(shipmentStatuses),
  location: z.string().trim().min(1).max(255),
  description: z.string().trim().min(1).max(1000),
  estimatedDelivery: z.string().datetime().optional(),
});

const allowedTransitions: Record<ShipmentStatus, readonly ShipmentStatus[]> = {
  pending: ["in-transit", "cancelled"],
  "in-transit": ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export function isShipmentStatus(value: string): value is ShipmentStatus {
  return shipmentStatuses.includes(value as ShipmentStatus);
}

export function canTransitionShipmentStatus(
  currentStatus: string,
  nextStatus: ShipmentStatus
) {
  return (
    isShipmentStatus(currentStatus) &&
    allowedTransitions[currentStatus].includes(nextStatus)
  );
}

export function getShipmentProgress(status: ShipmentStatus) {
  const progress: Record<ShipmentStatus, number> = {
    pending: 15,
    "in-transit": 65,
    delivered: 100,
    cancelled: 0,
  };

  return progress[status];
}
