import { z } from "zod";

const liveQuoteSchema = z.object({
  currency: z.string().trim().min(1).default("USD"),
  base: z.number().nonnegative(),
  distanceAdjustment: z.number(),
  serviceAdjustment: z.number(),
  insurance: z.number().nonnegative(),
  total: z.number().nonnegative(),
  estimatedDays: z.number().int().positive(),
});

export async function getLiveQuote(input: Record<string, unknown>) {
  const baseUrl = process.env.CARRIER_API_BASE_URL?.trim();
  const token = process.env.CARRIER_API_TOKEN?.trim();

  if (!baseUrl || !token) {
    throw new Error(
      "Live quoting requires CARRIER_API_BASE_URL and CARRIER_API_TOKEN"
    );
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/quotes`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Carrier quote API failed (${response.status})${text ? `: ${text.slice(0, 300)}` : ""}`
    );
  }

  const payload = text ? JSON.parse(text) : {};
  return liveQuoteSchema.parse(payload.quote ?? payload);
}

export async function getLiveCarrierServices() {
  const baseUrl = process.env.CARRIER_API_BASE_URL?.trim();
  const token = process.env.CARRIER_API_TOKEN?.trim();

  if (!baseUrl || !token) {
    throw new Error(
      "Live service discovery requires CARRIER_API_BASE_URL and CARRIER_API_TOKEN"
    );
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/services`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Carrier service discovery failed (${response.status})${text ? `: ${text.slice(0, 300)}` : ""}`
    );
  }

  const payload = text ? JSON.parse(text) : {};
  return Array.isArray(payload.services) ? payload.services : payload;
}
