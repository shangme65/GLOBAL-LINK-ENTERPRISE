import { createHmac, timingSafeEqual } from "crypto";
import { OWN_CARRIER } from "@/lib/shipments";

export type CarrierLabel = {
  reference: string;
  labelData: string;
  format: string;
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
  reconcileStatus?(trackingNumber: string): Promise<{
    status: string;
    location?: string;
    description?: string;
  }>;
}

// Global Link's own deliveries. Staff update the tracking status, so there is
// no outside status to reconcile.
export class OwnDeliveryProvider implements CarrierProvider {
  async createLabel(shipment: {
    trackingNumber: string;
    origin: string;
    destination: string;
    weight: number;
    dimensions: string;
  }) {
    const label = [
      "GLOBAL LINK ENTERPRISE",
      `Tracking: ${shipment.trackingNumber}`,
      "",
      `From: ${shipment.origin}`,
      `To: ${shipment.destination}`,
      "",
      `Weight: ${shipment.weight} kg`,
      `Dimensions: ${shipment.dimensions}`,
    ].join("\n");
    return {
      reference: shipment.trackingNumber,
      labelData: Buffer.from(label, "utf8").toString("base64"),
      format: "text/plain; charset=utf-8",
    };
  }

  async cancelShipment() {}

  async schedulePickup(input: { trackingNumber: string }) {
    return { confirmation: input.trackingNumber };
  }
}

export class LiveCarrierProvider implements CarrierProvider {
  constructor(private readonly carrierName: string) {}

  private getConfig() {
    const baseUrl = process.env.CARRIER_API_BASE_URL?.trim();
    const token = process.env.CARRIER_API_TOKEN?.trim();
    if (!baseUrl || !token) {
      throw new Error(
        "Live carrier integration requires CARRIER_API_BASE_URL and CARRIER_API_TOKEN"
      );
    }
    return { baseUrl: baseUrl.replace(/\/$/, ""), token };
  }

  private async request(
    path: string,
    body: Record<string, unknown>,
    idempotencyKey?: string
  ) {
    const { baseUrl, token } = this.getConfig();
    const response = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Carrier": this.carrierName,
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(
        `Carrier API ${path} failed (${response.status})${text ? `: ${text.slice(0, 300)}` : ""}`
      );
    }
    return text ? JSON.parse(text) : {};
  }

  async createLabel(shipment: {
    trackingNumber: string;
    origin: string;
    destination: string;
    weight: number;
    dimensions: string;
  }) {
    const result = await this.request(
      "/labels",
      {
        carrier: this.carrierName,
        ...shipment,
      },
      `label:${shipment.trackingNumber}`
    );
    if (!result.reference || !result.labelData) {
      throw new Error("Carrier API label response is missing reference or labelData");
    }
    return {
      reference: String(result.reference),
      labelData: String(result.labelData),
      format: String(result.format || "application/pdf"),
    };
  }

  async cancelShipment(trackingNumber: string) {
    await this.request(
      `/shipments/${encodeURIComponent(trackingNumber)}/cancel`,
      { carrier: this.carrierName, trackingNumber },
      `cancel:${trackingNumber}`
    );
  }

  async schedulePickup(input: {
    trackingNumber: string;
    pickupDate: string;
    pickupWindow: string;
  }) {
    const result = await this.request(
      "/pickups",
      { carrier: this.carrierName, ...input },
      `pickup:${input.trackingNumber}:${input.pickupDate}:${input.pickupWindow}`
    );
    if (!result.confirmation) {
      throw new Error("Carrier API pickup response is missing confirmation");
    }
    return {
      confirmation: String(result.confirmation),
    };
  }

  async reconcileStatus(trackingNumber: string) {
    const result = await this.request(
      `/shipments/${encodeURIComponent(trackingNumber)}/status`,
      { carrier: this.carrierName, trackingNumber }
    );
    if (!result.status) {
      throw new Error("Carrier status response is missing status");
    }
    return {
      status: String(result.status),
      location: result.location ? String(result.location) : undefined,
      description: result.description ? String(result.description) : undefined,
    };
  }
}

export async function retryCarrierOperation<T>(
  operation: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 100
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === attempts) break;

      await new Promise((resolve) =>
        setTimeout(resolve, baseDelayMs * 2 ** (attempt - 1))
      );
    }
  }

  throw lastError;
}

export function getCarrierProvider(carrier = OWN_CARRIER): CarrierProvider {
  const name = carrier.trim().toLowerCase() || OWN_CARRIER;
  return name === OWN_CARRIER
    ? new OwnDeliveryProvider()
    : new LiveCarrierProvider(name);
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
