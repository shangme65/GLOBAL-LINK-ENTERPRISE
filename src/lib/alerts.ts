export async function sendReconciliationAlert(input: {
  paymentDifferences: number;
  shipmentDifferences: number;
  errors: number;
}) {
  const webhookUrl = process.env.ALERT_WEBHOOK_URL?.trim();
  if (!webhookUrl) return false;

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event: "reconciliation.completed",
      occurredAt: new Date().toISOString(),
      ...input,
    }),
  });

  if (!response.ok) {
    throw new Error(`Alert webhook failed (${response.status})`);
  }

  return true;
}
