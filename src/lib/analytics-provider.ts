import { z } from "zod";

const analyticsEventSchema = z.object({
  name: z.string().trim().min(1).max(200),
  properties: z.record(z.unknown()).default({}),
  occurredAt: z.string().datetime().optional(),
});

export async function sendAnalyticsEvent(
  event: z.infer<typeof analyticsEventSchema>
) {
  const baseUrl = process.env.ANALYTICS_API_BASE_URL?.trim();
  const token = process.env.ANALYTICS_API_TOKEN?.trim();

  if (!baseUrl || !token) {
    throw new Error(
      "Live analytics requires ANALYTICS_API_BASE_URL and ANALYTICS_API_TOKEN"
    );
  }

  const body = analyticsEventSchema.parse(event);
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/events`, {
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
      `Analytics API failed (${response.status})${text ? `: ${text.slice(0, 300)}` : ""}`
    );
  }
}
