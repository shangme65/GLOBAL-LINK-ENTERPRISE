"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Payment = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  receiptUrl: string | null;
  createdAt: string;
  shipment: {
    trackingNumber: string;
    origin: string;
    destination: string;
  };
};

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadPayments = async () => {
      try {
        const response = await fetch("/api/payments");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to load payments");
        }

        setPayments(data.payments);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load payments"
        );
      } finally {
        setLoading(false);
      }
    };

    loadPayments();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold gradient-text">Payments</h1>

      {error && (
        <p className="p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg">
          {error}
        </p>
      )}
      {loading && <p className="text-gray-600 dark:text-gray-300">Loading payments...</p>}
      {!loading && payments.length === 0 && (
        <p className="text-gray-600 dark:text-gray-300">No payments have been created yet.</p>
      )}

      <div className="grid gap-4">
        {payments.map((payment) => (
          <div key={payment.id} className="glass-effect p-6 rounded-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="font-bold text-gray-900 dark:text-gray-100">
                  {payment.shipment.trackingNumber}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {payment.shipment.origin} to {payment.shipment.destination}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {new Date(payment.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-semibold">
                  {(payment.amount / 100).toFixed(2)}{" "}
                  {payment.currency.toUpperCase()}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-300">{payment.status}</p>
                {payment.receiptUrl && payment.status === "paid" && (
                  <Link
                    href={payment.receiptUrl}
                    className="text-primary-600 dark:text-primary-300 font-semibold block"
                  >
                    Download receipt
                  </Link>
                )}
                {payment.status === "paid" && (
                  <Link
                    href={`/api/payments/${payment.id}/invoice`}
                    className="text-primary-600 dark:text-primary-300 font-semibold block"
                  >
                    Download invoice
                  </Link>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
