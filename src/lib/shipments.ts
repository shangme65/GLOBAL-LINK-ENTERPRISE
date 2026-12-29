import { z } from "zod";
import { countryName, isCountryCode, STATE_REQUIRED } from "@/lib/countries";
import { itemCategoryKeys } from "@/lib/item-categories";

export const shipmentStatuses = [
  "pending",
  "in-transit",
  "delivered",
  "cancelled",
] as const;

export type ShipmentStatus = (typeof shipmentStatuses)[number];

// Global Link delivers every shipment itself.
export const OWN_CARRIER = "global-link";

export const shippingServices = ["standard", "express"] as const;

export type ShippingService = (typeof shippingServices)[number];

export const trackingNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^GL-\d{4}-[A-F0-9]{12}$/, "Enter a valid Global Link tracking number");

const locationFields = {
  line1: z.string().trim().min(1).max(255),
  line2: z.string().trim().max(255).optional(),
  city: z.string().trim().min(1).max(100),
  // Some countries have no states or no postal codes.
  state: z.string().trim().max(100).default(""),
  postalCode: z.string().trim().max(20).default(""),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine(isCountryCode, "Select a country"),
};

const locationSchema = z.object(locationFields);

const contactSchema = locationSchema.extend({
  name: z.string().trim().min(1).max(100),
});

export const quoteSchema = z.object({
  sender: locationSchema,
  recipient: locationSchema,
  category: z.enum(itemCategoryKeys),
  weight: z.number().positive().max(10_000),
  length: z.number().positive().max(1_000),
  width: z.number().positive().max(1_000),
  height: z.number().positive().max(1_000),
  quantity: z.number().int().positive().max(20).default(1),
  declaredValue: z.number().positive().max(1_000_000),
  insuranceSelected: z.boolean().default(false),
});

export const shipmentCreateSchema = quoteSchema.extend({
  sender: contactSchema,
  recipient: contactSchema,
  service: z.enum(shippingServices),
  quoteToken: z.string().max(200),
  description: z.string().trim().max(1000).optional(),
  customsRequired: z.boolean().default(false),
  customsDocuments: z.array(z.string().trim().min(1).max(255)).default([]),
});

export function formatAddress(address: z.infer<typeof contactSchema>) {
  return [
    address.name,
    address.line1,
    address.line2,
    address.city,
    [address.state, address.postalCode].filter(Boolean).join(" "),
    countryName(address.country),
  ]
    .filter(Boolean)
    .join(", ");
}

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(100),
  type: z.enum(["sender", "recipient"]),
  name: z.string().trim().min(1).max(100),
  company: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(50).optional(),
  ...locationFields,
});

export function validateAddress(
  address: z.infer<typeof addressSchema>
) {
  const issues: string[] = [];

  if (!/[\p{L}\p{N}]/u.test(address.line1)) {
    issues.push("Street address must contain alphanumeric characters");
  }
  if (address.postalCode && !/[A-Za-z0-9]/.test(address.postalCode)) {
    issues.push("Postal code must contain alphanumeric characters");
  }
  if (STATE_REQUIRED.includes(address.country) && !address.state) {
    issues.push(
      `State or province is required for ${countryName(address.country)}`
    );
  }

  return { valid: issues.length === 0, issues };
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
