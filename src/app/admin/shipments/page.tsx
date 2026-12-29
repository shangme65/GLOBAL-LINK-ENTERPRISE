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
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [carrierFilter, setCarrierFilter] = useState("all");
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

  const update = async (
    shipment: Shipment,
    status: string,
    location: string,
    description: string
  ) => {
    setError("");
    const response = await fetch("/api/admin/shipments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: shipment.id, status, location, description }),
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

  const visibleShipments = shipments.filter((shipment) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      shipment.trackingNumber.toLowerCase().includes(query) ||
      shipment.origin.toLowerCase().includes(query) ||
      shipment.destination.toLowerCase().includes(query) ||
      (shipment.user.name || "").toLowerCase().includes(query) ||
      shipment.user.email.toLowerCase().includes(query);
    const matchesStatus =
      statusFilter === "all" || shipment.status === statusFilter;
    const matchesCarrier =
      carrierFilter === "all" || shipment.carrier === carrierFilter;

    return matchesSearch && matchesStatus && matchesCarrier;
  });

  const carriers = Array.from(
    new Set(shipments.map((shipment) => shipment.carrier))
  ).sort();

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600 dark:text-primary-300">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Manage Shipments</h1>
        {error && <p className="p-4 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg">{error}</p>}
        <div className="grid md:grid-cols-3 gap-3">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tracking, route, or customer"
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in-transit">In transit</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            value={carrierFilter}
            onChange={(event) => setCarrierFilter(event.target.value)}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="all">All carriers</option>
            {carriers.map((carrier) => (
              <option key={carrier} value={carrier}>
                {carrier}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-4">
          {visibleShipments.map((shipment) => (
            <div key={shipment.id} className="glass-effect p-6 rounded-2xl">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <p className="font-bold">{shipment.trackingNumber}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    {shipment.origin} to {shipment.destination}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {shipment.user.name || shipment.user.email} · {shipment.carrier} · {shipment.service}
                  </p>
                </div>
                <select
                  value={shipment.status}
                  onChange={(event) => {
                    const status = event.target.value;
                    if (status === shipment.status) return;
                    const location = window.prompt(
                      "Where did this status update occur?",
                      status === "delivered" ? shipment.destination : shipment.origin
                    );
                    if (!location?.trim()) return;
                    const description = window.prompt(
                      "Add a tracking event description:",
                      `Shipment status updated to ${status.replace("-", " ")}`
                    );
                    if (!description?.trim()) return;
                    update(shipment, status, location.trim(), description.trim());
                  }}
                  className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
                >
                  <option value="pending">Pending</option>
                  <option value="in-transit">In Transit</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          ))}
          {visibleShipments.length === 0 && (
            <p className="text-gray-600 dark:text-gray-300">No shipments match these filters.</p>
          )}
        </div>
      </div>
    </main>
  );
}
