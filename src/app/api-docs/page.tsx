import Link from "next/link";

export default function ApiDocsPage() {
  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-4xl mx-auto space-y-6 text-gray-800 dark:text-gray-100">
        <Link href="/" className="text-primary-600 dark:text-primary-300">Back to home</Link>
        <h1 className="text-4xl font-bold gradient-text">Global Link API</h1>
        <p className="text-gray-600 dark:text-gray-300">
          Versioned endpoints use JSON and require a bearer API key created in the developer portal. Keys only access shipments owned by the key’s account.
        </p>
        <section className="glass-effect p-6 rounded-2xl">
          <h2 className="text-xl font-bold">List shipments</h2>
          <code>GET /api/v1/shipments</code>
          <p className="mt-2">Send <code>Authorization: Bearer gle_…</code>. Optional query parameters: <code>limit</code> (1–100, default 50) and <code>cursor</code> (the prior response’s <code>meta.nextCursor</code>).</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-100 dark:bg-gray-900 p-4">{`curl "https://your-domain/api/v1/shipments?limit=50" \\
  -H "Authorization: Bearer gle_YOUR_KEY"`}</pre>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-100 dark:bg-gray-900 p-4">{`{
  "data": [{ "id": "…", "trackingNumber": "GL-2026-…", "status": "pending" }],
  "meta": { "count": 1, "limit": 50, "nextCursor": null }
}`}</pre>
        </section>
        <section className="glass-effect p-6 rounded-2xl">
          <h2 className="text-xl font-bold">Track a shipment</h2>
          <code>GET /api/v1/tracking/{`{trackingNumber}`}</code>
          <p className="mt-2">Requires the same bearer key. A key can only track shipments belonging to its account.</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-100 dark:bg-gray-900 p-4">{`{
  "data": {
    "trackingNumber": "GL-2026-…",
    "status": "in-transit",
    "trackingHistory": []
  }
}`}</pre>
        </section>
        <section className="glass-effect p-6 rounded-2xl">
          <h2 className="text-xl font-bold">Create a webhook subscription</h2>
          <code>POST /api/v1/webhooks</code>
          <p className="mt-2">The secret must be 16–255 characters. Supported events are <code>shipment.updated</code> and <code>payment.paid</code>.</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-100 dark:bg-gray-900 p-4">{`{
  "url": "https://example.com/webhook",
  "secret": "long-random-secret",
  "events": ["shipment.updated"]
}`}</pre>
          <p className="mt-3">Deliveries include <code>X-Global-Link-Signature</code>: the lowercase hex HMAC-SHA256 of the exact raw JSON body, using your subscription secret. Verify the signature before processing the event.</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-100 dark:bg-gray-900 p-4">{`{
  "event": "shipment.updated",
  "data": { "shipmentId": "…", "trackingNumber": "GL-2026-…", "status": "in-transit" },
  "createdAt": "2026-12-27T12:00:00.000Z"
}`}</pre>
        </section>
        <section className="glass-effect p-6 rounded-2xl">
          <h2 className="text-xl font-bold">Errors and limits</h2>
          <p className="mt-2">Responses use standard HTTP status codes. Invalid or missing API keys return <code>401</code>; unknown resources return <code>404</code>. Versioned API requests are limited to 60 per minute per client IP. A limit response returns <code>429</code> and a <code>Retry-After</code> header.</p>
        </section>
        <section className="glass-effect p-6 rounded-2xl">
          <h2 className="text-xl font-bold">Manage API keys</h2>
          <p className="mt-2">Create and revoke keys in the <Link href="/developer" className="text-primary-600 dark:text-primary-300 underline">developer portal</Link>. A revoked key stops authenticating immediately. The full key is shown only when it is created.</p>
        </section>
      </div>
    </main>
  );
}
