"use client";

import { useEffect, useState } from "react";

type Difference = Record<string, unknown>;

export default function AdminReconciliationPage() {
  const [payments, setPayments] = useState<Difference[]>([]);
  const [shipments, setShipments] = useState<Difference[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    const response = await fetch("/api/admin/reconciliation");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Failed to load reconciliation");
    setPayments(data.payments || []);
    setShipments(data.shipments || []);
  };

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, []);

  const apply = async () => {
    setError("");
    setMessage("");
    const response = await fetch("/api/admin/reconciliation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apply: true }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Failed to apply reconciliation");
      return;
    }
    setMessage(
      `Applied ${data.paymentUpdates} payment and ${data.shipmentUpdates} shipment updates`
    );
    await load();
  };

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold gradient-text">Reconciliation</h1>
          <button
            type="button"
            onClick={apply}
            className="rounded-lg bg-primary-600 px-5 py-3 font-semibold text-white"
          >
            Apply safe updates
          </button>
        </div>
        {error && <p className="rounded-lg bg-red-50 dark:bg-red-900/40 p-4 text-red-700 dark:text-red-300">{error}</p>}
        {message && <p className="rounded-lg bg-green-50 dark:bg-green-900/40 p-4 text-green-700 dark:text-green-300">{message}</p>}

        <section className="glass-effect rounded-2xl p-6">
          <h2 className="mb-4 text-xl font-bold">Payments</h2>
          {payments.length === 0 && <p className="text-gray-600 dark:text-gray-300">No payment differences detected.</p>}
          <div className="space-y-3">
            {payments.map((item, index) => (
              <pre key={index} className="overflow-auto rounded-lg bg-gray-50 dark:bg-gray-950 p-3 text-sm">
                {JSON.stringify(item, null, 2)}
              </pre>
            ))}
          </div>
        </section>

        <section className="glass-effect rounded-2xl p-6">
          <h2 className="mb-4 text-xl font-bold">Shipments</h2>
          {shipments.length === 0 && <p className="text-gray-600 dark:text-gray-300">No shipment differences detected.</p>}
          <div className="space-y-3">
            {shipments.map((item, index) => (
              <pre key={index} className="overflow-auto rounded-lg bg-gray-50 dark:bg-gray-950 p-3 text-sm">
                {JSON.stringify(item, null, 2)}
              </pre>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
