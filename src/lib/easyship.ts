import type { z } from "zod";
import { ITEM_CATEGORIES } from "@/lib/item-categories";
import type { quoteSchema, ShippingService } from "@/lib/shipments";

type QuoteInput = z.infer<typeof quoteSchema>;

type EasyshipRate = {
  currency?: string;
  total_charge?: number | null;
  min_delivery_time?: number | null;
  max_delivery_time?: number | null;
};

export type LiveRate = {
  service: ShippingService;
  carrierCharge: number;
  estimatedDays: number;
};

// The message is safe to show to customers.
export class QuoteError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

const token = () => process.env.EASYSHIP_API_TOKEN?.trim();

export function getLiveRateMode(): "off" | "test" | "live" {
  const value = token();
  if (!value) return "off";
  return value.startsWith("sand_") ? "test" : "live";
}

function toAddress(address: QuoteInput["sender"]) {
  return {
    city: address.city,
    state: address.state,
    postal_code: address.postalCode || "0", // Easyship's value for "no postal code"
    country_alpha2: address.country,
  };
}

// Sends only what is needed to price the parcel: no names, phones or notes.
export function buildRateRequest(input: QuoteInput) {
  const parcel = {
    total_actual_weight: input.weight / input.quantity,
    box: { length: input.length, width: input.width, height: input.height },
    items: [
      {
        description: ITEM_CATEGORIES[input.category],
        category: input.category,
        quantity: 1,
        declared_currency: "USD",
        declared_customs_value: Math.max(
          Math.round((input.declaredValue / input.quantity) * 100) / 100,
          0.01
        ),
      },
    ],
  };

  return {
    origin_address: toAddress(input.sender),
    destination_address: {
      line_1: input.recipient.line1,
      ...toAddress(input.recipient),
    },
    incoterms: "DDU",
    calculate_tax_and_duties: false,
    courier_settings: { apply_shipping_rules: false },
    shipping_settings: {
      units: { weight: "kg", dimensions: "cm" },
      output_currency: "USD",
    },
    parcels: Array.from({ length: input.quantity }, () => parcel),
  };
}

// Standard is the cheapest rate. Express is the fastest, if it beats standard.
export function pickRates(rates: EasyshipRate[]): LiveRate[] {
  const usable = rates.flatMap((rate) => {
    const carrierCharge = rate.total_charge;
    const estimatedDays = rate.max_delivery_time ?? rate.min_delivery_time;
    return rate.currency === "USD" &&
      typeof carrierCharge === "number" &&
      carrierCharge > 0 &&
      typeof estimatedDays === "number" &&
      estimatedDays >= 0
      ? [{ carrierCharge, estimatedDays: Math.max(Math.ceil(estimatedDays), 1) }]
      : [];
  });
  if (usable.length === 0) return [];

  const [cheapest] = [...usable].sort(
    (a, b) =>
      a.carrierCharge - b.carrierCharge || a.estimatedDays - b.estimatedDays
  );
  const [fastest] = [...usable].sort(
    (a, b) =>
      a.estimatedDays - b.estimatedDays || a.carrierCharge - b.carrierCharge
  );

  return [
    { service: "standard", ...cheapest },
    ...(fastest.estimatedDays < cheapest.estimatedDays
      ? [{ service: "express" as const, ...fastest }]
      : []),
  ];
}

export async function getLiveRates(input: QuoteInput): Promise<LiveRate[]> {
  const host =
    getLiveRateMode() === "test" ? "public-api-sandbox" : "public-api";

  let response: Response;
  let data: {
    rates?: EasyshipRate[];
    error?: { code?: string; request_id?: string };
  } | null;
  try {
    response = await fetch(`https://${host}.easyship.com/2024-09/rates`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildRateRequest(input)),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    data = await response.json().catch(() => null);
  } catch (error) {
    console.error(
      "Easyship rate request failed:",
      error instanceof Error ? error.name : "unknown error"
    );
    throw new QuoteError(
      "We couldn't get a price right now. Please try again in a moment.",
      503
    );
  }

  if (!response.ok) {
    console.error("Easyship rejected a rate request:", {
      status: response.status,
      code: data?.error?.code,
      requestId: data?.error?.request_id,
    });
    if (response.status === 422) {
      throw new QuoteError(
        "We couldn't price this shipment. Check the city, state, postal code and package details.",
        422
      );
    }
    throw new QuoteError(
      "We couldn't get a price right now. Please try again later or contact us.",
      503
    );
  }

  const rates = pickRates(Array.isArray(data?.rates) ? data.rates : []);
  if (rates.length === 0) {
    throw new QuoteError(
      "We don't have a price for this route and package. Please contact us.",
      422
    );
  }
  return rates;
}
