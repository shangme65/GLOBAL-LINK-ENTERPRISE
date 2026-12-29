"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Analytics = {
  shipments: number;
  delivered: number;
  inTransit: number;
  deliveryRate: number;
  paidRevenueCents: number;
  delayedShipments: number;
  exceptions: number;
  byCarrier: Array<{ carrier: string; status: string; count: number }>;
};

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  useEffect(() => {
    fetch("/api/analytics")
      .then((response) => response.json())
      .then((data) => setAnalytics(data.analytics || null));
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/dashboard" className="text-primary-600 dark:text-primary-300">Back to dashboard</Link>
        <h1 className="text-3xl font-bold gradient-text">Advanced Analytics</h1>
        {analytics && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="glass-effect p-6 rounded-2xl">
              <p>Shipments</p><p className="text-3xl font-bold">{analytics.shipments}</p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p>Delivered</p><p className="text-3xl font-bold">{analytics.delivered}</p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p>Delivery rate</p><p className="text-3xl font-bold">{(analytics.deliveryRate * 100).toFixed(1)}%</p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p>Paid revenue</p><p className="text-3xl font-bold">${(analytics.paidRevenueCents / 100).toFixed(2)}</p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p>Overdue shipments</p><p className="text-3xl font-bold">{analytics.delayedShipments}</p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p>Delivery exceptions</p><p className="text-3xl font-bold">{analytics.exceptions}</p>
            </div>
          </div>
        )}
        {analytics && (
          <section className="glass-effect p-6 rounded-2xl">
            <h2 className="text-xl font-bold mb-4">Carrier status breakdown</h2>
            {analytics.byCarrier.length === 0 ? (
              <p className="text-gray-600 dark:text-gray-300">No carrier shipment data yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="py-2 pr-4">Carrier</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Shipments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.byCarrier.map((item) => (
                      <tr key={`${item.carrier}-${item.status}`} className="border-b border-gray-100 dark:border-gray-700">
                        <td className="py-2 pr-4">{item.carrier}</td>
                        <td className="py-2 pr-4">{item.status}</td>
                        <td className="py-2">{item.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
