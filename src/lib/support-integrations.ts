import { z } from "zod";

const assessmentSchema = z.object({
  currency: z.string().trim().min(1).default("USD"),
  duties: z.number().nonnegative(),
  taxes: z.number().nonnegative(),
  fees: z.number().nonnegative(),
  convertedTotal: z.number().nonnegative().optional(),
  estimatedRate: z.number().positive().optional(),
});

function providerConfig() {
  const baseUrl = process.env.CUSTOMS_TAX_API_BASE_URL?.trim();
  const token = process.env.CUSTOMS_TAX_API_TOKEN?.trim();

  if (!baseUrl || !token) {
    throw new Error(
      "Live customs/tax integration requires CUSTOMS_TAX_API_BASE_URL and CUSTOMS_TAX_API_TOKEN"
    );
  }

  return { baseUrl: baseUrl.replace(/\/$/, ""), token };
}

async function postAssessment(path: string, body: Record<string, unknown>) {
  const { baseUrl, token } = providerConfig();
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Supporting integration ${path} failed (${response.status})${text ? `: ${text.slice(0, 300)}` : ""}`
    );
  }

  return text ? JSON.parse(text) : {};
}

export async function getCustomsTaxAssessment(input: {
  origin: string;
  destination: string;
  declaredValue: number;
  currency: string;
  description?: string;
}) {
  const payload = await postAssessment("/assessment", input);
  return assessmentSchema.parse(payload.assessment ?? payload);
}

export async function convertCurrency(input: {
  amount: number;
  fromCurrency: string;
  toCurrency: string;
}) {
  const payload = await postAssessment("/convert", input);
  const result = z
    .object({
      convertedAmount: z.number().nonnegative(),
      rate: z.number().positive(),
    })
    .parse(payload);

  return result;
}
