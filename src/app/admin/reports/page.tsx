"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Report = {
  shipments: number;
  paidRevenueCents: number;
  openClaims: number;
  byCarrier: Array<{ carrier: string; count: number }>;
  byStatus: Array<{ status: string; count: number }>;
};

export default function AdminReportsPage() {
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    fetch("/api/admin/reports")
      .then((response) => response.json())
      .then((data) => setReport(data.reports || null));
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Reports</h1>
        {report && (
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="glass-effect p-6 rounded-2xl">
              <p className="text-sm text-gray-500">Shipments</p>
              <p className="text-3xl font-bold">{report.shipments}</p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p className="text-sm text-gray-500">Paid revenue</p>
              <p className="text-3xl font-bold">
                ${(report.paidRevenueCents / 100).toFixed(2)}
              </p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p className="text-sm text-gray-500">Open claims</p>
              <p className="text-3xl font-bold">{report.openClaims}</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
