"use client";

import { useEffect, useState } from "react";

type Delivery = {
  id: string;
  event: string;
  status: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  subscription: { url: string; active: boolean };
};

export default function AdminWebhooksPage() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [error, setError] = useState("");

  const load = async () => {
    const response = await fetch("/api/admin/webhooks");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Failed to load deliveries");
    setDeliveries(data.deliveries || []);
  };

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, []);

  const retry = async (id: string) => {
    setError("");
    const response = await fetch("/api/admin/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Retry failed");
      await load();
      return;
    }
    await load();
  };

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <h1 className="text-3xl font-bold gradient-text">Webhook Deliveries</h1>
        {error && <p className="rounded-lg bg-red-50 dark:bg-red-900/40 p-4 text-red-700 dark:text-red-300">{error}</p>}
        <div className="grid gap-4">
          {deliveries.map((delivery) => (
            <div key={delivery.id} className="glass-effect rounded-2xl p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold">{delivery.event} · {delivery.status}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-300 break-all">{delivery.subscription.url}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Attempts: {delivery.attempts}</p>
                  {delivery.lastError && (
                    <p className="text-sm text-red-700 dark:text-red-300">{delivery.lastError}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => retry(delivery.id)}
                  className="rounded-lg bg-primary-600 px-4 py-2 font-semibold text-white"
                >
                  Retry
                </button>
              </div>
            </div>
          ))}
          {deliveries.length === 0 && <p className="text-gray-600 dark:text-gray-300">No webhook deliveries.</p>}
        </div>
      </div>
    </main>
  );
}
