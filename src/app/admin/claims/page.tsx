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
    fetch("/api/claims")
      .then((response) => response.json())
      .then((data) => setClaims(data.claims || []))
      .catch(() => setError("Failed to load claims"));
  }, []);

  const update = async (claim: Claim, status: string) => {
    const response = await fetch(`/api/admin/claims/${claim.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Failed to update claim");
      return;
    }
    setClaims((current) =>
      current.map((item) =>
        item.id === claim.id ? { ...item, status } : item
      )
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Manage Claims</h1>
        {error && <p className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</p>}
        {claims.map((claim) => (
          <div key={claim.id} className="glass-effect p-6 rounded-2xl">
            <p className="font-bold">{claim.shipment.trackingNumber}</p>
            <p className="text-sm text-gray-500">{claim.type}</p>
            <p className="my-3 text-gray-700">{claim.description}</p>
            <select
              value={claim.status}
              onChange={(event) => update(claim, event.target.value)}
              className="px-4 py-3 border border-gray-300 rounded-lg"
            >
              <option value="submitted">Submitted</option>
              <option value="reviewing">Reviewing</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
        ))}
      </div>
    </main>
  );
}
