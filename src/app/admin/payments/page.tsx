"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { isOwner } from "@/lib/roles";

type Payment = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  refundStatus: string | null;
  shipment: {
    trackingNumber: string;
  };
};

export default function AdminPaymentsPage() {
  const { data: session } = useSession();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");

  const load = async () => {
    const response = await fetch("/api/payments");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Failed to load payments");
    setPayments(data.payments || []);
  };

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, []);

  const refund = async (payment: Payment) => {
    setError("");
    const response = await fetch(`/api/payments/${payment.id}/refund`, {
      method: "POST",
    });
    const data = await response.json();

    if (!response.ok) {
      setError(data.error || "Failed to refund payment");
      return;
    }

    setPayments((current) =>
      current.map((item) =>
        item.id === payment.id
          ? { ...item, refundStatus: data.refund.status }
          : item
      )
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600 dark:text-primary-300">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Manage Payments</h1>
        {error && (
          <p className="p-4 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg">{error}</p>
        )}
        {payments.map((payment) => (
          <div key={payment.id} className="glass-effect p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="font-bold">{payment.shipment.trackingNumber}</p>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {(payment.amount / 100).toFixed(2)} {payment.currency.toUpperCase()} · {payment.status}
              </p>
              {payment.refundStatus && (
                <p className="text-sm text-orange-700 dark:text-orange-300">
                  Refund: {payment.refundStatus}
                </p>
              )}
            </div>
            {isOwner(session?.user.role) && payment.status === "paid" && !payment.refundStatus && (
              <button
                type="button"
                onClick={() => refund(payment)}
                className="px-5 py-3 bg-orange-600 text-white rounded-lg font-semibold"
              >
                Refund payment
              </button>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
