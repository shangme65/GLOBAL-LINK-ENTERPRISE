"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Shipment = {
  id: string;
  trackingNumber: string;
  origin: string;
  destination: string;
  status: string;
  carrier: string;
  service: string;
  user: { name: string | null; email: string };
};

export default function AdminShipmentsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [error, setError] = useState("");

  const load = async () => {
    const response = await fetch("/api/admin/shipments");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Failed to load shipments");
    setShipments(data.shipments);
  };

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, []);

  const update = async (shipment: Shipment, status: string) => {
    setError("");
    const response = await fetch("/api/admin/shipments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: shipment.id, status }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Failed to update shipment");
      return;
    }
    setShipments((current) =>
      current.map((item) =>
        item.id === shipment.id ? { ...item, status } : item
      )
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Manage Shipments</h1>
        {error && <p className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</p>}
        <div className="grid gap-4">
          {shipments.map((shipment) => (
            <div key={shipment.id} className="glass-effect p-6 rounded-2xl">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <p className="font-bold">{shipment.trackingNumber}</p>
                  <p className="text-sm text-gray-600">
                    {shipment.origin} to {shipment.destination}
                  </p>
                  <p className="text-sm text-gray-500">
                    {shipment.user.name || shipment.user.email} · {shipment.carrier} · {shipment.service}
                  </p>
                </div>
                <select
                  value={shipment.status}
                  onChange={(event) => update(shipment, event.target.value)}
                  className="px-4 py-3 border border-gray-300 rounded-lg"
                >
                  <option value="pending">Pending</option>
                  <option value="in-transit">In Transit</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
