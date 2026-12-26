import Link from "next/link";

export default function ApiDocsPage() {
  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link href="/" className="text-primary-600">Back to home</Link>
        <h1 className="text-4xl font-bold gradient-text">Global Link API</h1>
        <p className="text-gray-600 dark:text-gray-300">
          Authenticate with a bearer API key created in the developer portal.
        </p>
        <section className="glass-effect p-6 rounded-2xl">
          <h2 className="text-xl font-bold">List shipments</h2>
          <code>GET /api/v1/shipments</code>
          <p>Authorization: Bearer gle_...</p>
          <p>Optional query parameters: limit (1-100, default 50) and cursor.</p>
        </section>
        <section className="glass-effect p-6 rounded-2xl">
          <h2 className="text-xl font-bold">Track a shipment</h2>
          <code>GET /api/v1/tracking/{`{trackingNumber}`}</code>
        </section>
        <section className="glass-effect p-6 rounded-2xl">
          <h2 className="text-xl font-bold">Create a webhook subscription</h2>
          <code>POST /api/v1/webhooks</code>
          <pre>{`{
  "url": "https://example.com/webhook",
  "secret": "long-random-secret",
  "events": ["shipment.updated"]
}`}</pre>
        </section>
      </div>
    </main>
  );
}
