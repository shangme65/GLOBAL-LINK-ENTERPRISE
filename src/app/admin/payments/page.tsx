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
  const [refundingId, setRefundingId] = useState("");
  const [transactionId, setTransactionId] = useState("");

  const load = async () => {
    const response = await fetch("/api/payments");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Failed to load payments");
    setPayments(data.payments || []);
  };

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, []);

  const act = async (payment: Payment, path: string, body: object) => {
    setError("");
    try {
      const response = await fetch(`/api/payments/${payment.id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setRefundingId("");
      await load();
    } catch (actionError) {
      setError(
        (actionError instanceof Error && actionError.message) ||
          "Failed to update payment"
      );
    }
  };

  const owner = isOwner(session?.user.role);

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
            {owner && ["underpaid", "review"].includes(payment.status) && (
              <div className="space-y-2">
                <p className="text-sm text-gray-600 dark:text-gray-300 max-w-sm">
                  {payment.status === "underpaid"
                    ? "The customer sent less than the price."
                    : "The customer paid an older price."}{" "}
                  Check the amount in NOWPayments first.
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => act(payment, "resolve", { action: "accept" })}
                    className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold"
                  >
                    Accept as paid
                  </button>
                  <button
                    type="button"
                    onClick={() => act(payment, "resolve", { action: "reopen" })}
                    className="px-5 py-3 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-lg font-semibold"
                  >
                    Ask to pay again
                  </button>
                </div>
              </div>
            )}
            {owner && payment.status === "paid" && !payment.refundStatus && (
              refundingId === payment.id ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    act(payment, "refund", { transactionId });
                  }}
                  className="space-y-2 max-w-sm"
                >
                  <label className="block text-sm text-gray-600 dark:text-gray-300">
                    Send the refund from your wallet first, then enter its
                    transaction ID.
                    <input
                      required
                      minLength={6}
                      value={transactionId}
                      onChange={(event) => setTransactionId(event.target.value)}
                      className="mt-1 w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
                    />
                  </label>
                  <div className="flex gap-3">
                    <button type="submit" className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold">
                      Record refund
                    </button>
                    <button
                      type="button"
                      onClick={() => setRefundingId("")}
                      className="px-5 py-3 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-lg font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setRefundingId(payment.id);
                    setTransactionId("");
                  }}
                  className="px-5 py-3 bg-orange-600 text-white rounded-lg font-semibold"
                >
                  Refund payment
                </button>
              )
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
