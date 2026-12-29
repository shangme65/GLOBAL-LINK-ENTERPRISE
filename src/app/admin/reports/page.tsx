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
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/reports")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Failed to load report");
        setReport(data.reports || null);
      })
      .catch((loadError) =>
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load report"
        )
      );
  }, []);

  const downloadCsv = (format: "csv" | "shipments" | "financial") => {
    window.location.href = `/api/admin/reports?format=${format}`;
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600 dark:text-primary-300">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Reports</h1>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => downloadCsv("csv")}
            className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold"
          >
            Export summary
          </button>
          <button
            type="button"
            onClick={() => downloadCsv("shipments")}
            className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold"
          >
            Export shipments
          </button>
          <button
            type="button"
            onClick={() => downloadCsv("financial")}
            className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold"
          >
            Export financial data
          </button>
        </div>
        {error && (
          <p className="p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg">
            {error}
          </p>
        )}
        {report && (
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="glass-effect p-6 rounded-2xl">
              <p className="text-sm text-gray-500 dark:text-gray-400">Shipments</p>
              <p className="text-3xl font-bold">{report.shipments}</p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p className="text-sm text-gray-500 dark:text-gray-400">Paid revenue</p>
              <p className="text-3xl font-bold">
                ${(report.paidRevenueCents / 100).toFixed(2)}
              </p>
            </div>
            <div className="glass-effect p-6 rounded-2xl">
              <p className="text-sm text-gray-500 dark:text-gray-400">Open claims</p>
              <p className="text-3xl font-bold">{report.openClaims}</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
