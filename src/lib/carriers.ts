import { createHash, createHmac, timingSafeEqual } from "crypto";

export type CarrierLabel = {
  reference: string;
  labelData: string;
  format: "text/plain";
};

export type CarrierStatusEvent = {
  trackingNumber: string;
  status: "pending" | "in-transit" | "delivered" | "cancelled";
  location: string;
  description: string;
};

export interface CarrierProvider {
  createLabel(shipment: {
    trackingNumber: string;
    origin: string;
    destination: string;
    weight: number;
    dimensions: string;
  }): Promise<CarrierLabel>;
  cancelShipment(trackingNumber: string): Promise<void>;
  schedulePickup(input: {
    trackingNumber: string;
    pickupDate: string;
    pickupWindow: string;
    instructions?: string;
  }): Promise<{ confirmation: string }>;
}

export class GlobalLinkCarrierProvider implements CarrierProvider {
  async createLabel(shipment: {
    trackingNumber: string;
    origin: string;
    destination: string;
    weight: number;
    dimensions: string;
  }) {
    const label = [
      "GLOBAL LINK SHIPPING LABEL",
      `Tracking: ${shipment.trackingNumber}`,
      `From: ${shipment.origin}`,
      `To: ${shipment.destination}`,
      `Weight: ${shipment.weight} kg`,
      `Dimensions: ${shipment.dimensions}`,
      "Carrier: Global Link",
    ].join("\n");

    return {
      reference: `GLC-${createHash("sha256")
        .update(shipment.trackingNumber)
        .digest("hex")
        .slice(0, 12)
        .toUpperCase()}`,
      labelData: Buffer.from(label).toString("base64"),
      format: "text/plain" as const,
    };
  }

  async cancelShipment(_trackingNumber: string) {
    return;
  }

  async schedulePickup(input: {
    trackingNumber: string;
    pickupDate: string;
    pickupWindow: string;
  }) {
    return {
      confirmation: `PU-${createHash("sha256")
        .update(
          `${input.trackingNumber}:${input.pickupDate}:${input.pickupWindow}`
        )
        .digest("hex")
        .slice(0, 10)
        .toUpperCase()}`,
    };
  }
}

export function getCarrierProvider() {
  return new GlobalLinkCarrierProvider();
}

export function verifyCarrierWebhook(
  payload: string,
  signature: string | null
) {
  const secret = process.env.CARRIER_WEBHOOK_SECRET;

  if (!secret || !signature) return false;

  const expected = createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected);
  const signatureBuffer = Buffer.from(signature);

  return (
    expectedBuffer.length === signatureBuffer.length &&
    timingSafeEqual(expectedBuffer, signatureBuffer)
  );
}
