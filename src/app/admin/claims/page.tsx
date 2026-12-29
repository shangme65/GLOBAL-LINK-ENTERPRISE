"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Claim = {
  id: string;
  type: string;
  description: string;
  status: string;
  resolution: string | null;
  shipment: { trackingNumber: string };
};

export default function AdminClaimsPage() {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/claims")
      .then((response) => response.json())
      .then((data) => setClaims(data.claims || []))
      .catch(() => setError("Failed to load claims"));
  }, []);

  const update = async (
    claim: Claim,
    status: string,
    resolution?: string
  ) => {
    setError("");
    const response = await fetch(`/api/admin/claims/${claim.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, ...(resolution ? { resolution } : {}) }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Failed to update claim");
      return;
    }
    setClaims((current) =>
      current.map((item) =>
        item.id === claim.id
          ? { ...item, status, ...(resolution ? { resolution } : {}) }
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
        <h1 className="text-3xl font-bold gradient-text">Manage Claims</h1>
        {error && <p className="p-4 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg">{error}</p>}
        {claims.map((claim) => (
          <div key={claim.id} className="glass-effect p-6 rounded-2xl">
            <p className="font-bold">{claim.shipment.trackingNumber}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{claim.type}</p>
            <p className="my-3 text-gray-700 dark:text-gray-200">{claim.description}</p>
            <select
              value={claim.status}
              onChange={(event) => {
                const status = event.target.value;
                const resolution =
                  status === "rejected" || status === "resolved"
                    ? window.prompt(
                        status === "rejected"
                          ? "Why is this claim being rejected?"
                          : "Record the claim resolution:"
                      )
                    : undefined;
                if (
                  (status === "rejected" || status === "resolved") &&
                  !resolution?.trim()
                ) {
                  return;
                }
                update(claim, status, resolution?.trim());
              }}
              className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
            >
              <option value={claim.status}>{claim.status}</option>
              {(claim.status === "submitted"
                ? ["reviewing", "approved", "rejected"]
                : claim.status === "reviewing"
                  ? ["approved", "rejected"]
                  : claim.status === "approved"
                    ? ["resolved"]
                    : []
              ).map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            {claim.resolution && (
              <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
                Resolution: {claim.resolution}
              </p>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
