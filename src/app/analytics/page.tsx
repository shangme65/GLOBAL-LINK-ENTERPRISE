"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Analytics = {
  shipments: number;
  delivered: number;
  inTransit: number;
  deliveryRate: number;
  paidRevenueCents: number;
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
        <Link href="/dashboard" className="text-primary-600">Back to dashboard</Link>
        <h1 className="text-3xl font-bold gradient-text">Advanced Analytics</h1>
        {analytics && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
          </div>
        )}
      </div>
    </main>
  );
}
