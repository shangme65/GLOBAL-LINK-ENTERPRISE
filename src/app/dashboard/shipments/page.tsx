"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { FaSearch, FaFilter, FaPlus } from "react-icons/fa";
import Link from "next/link";
import { getShipmentProgress, ShipmentStatus } from "@/lib/shipments";

type Shipment = {
  id: string;
  trackingNumber: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  weight: number;
  estimatedDelivery: string | null;
};

const statusStyles: Record<ShipmentStatus, string> = {
  pending: "text-yellow-600 dark:text-yellow-300 bg-yellow-100 dark:bg-yellow-900/40",
  "in-transit": "text-blue-600 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/40",
  delivered: "text-green-600 dark:text-green-300 bg-green-100 dark:bg-green-900/40",
  cancelled: "text-red-600 dark:text-red-300 bg-red-100 dark:bg-red-900/40",
};

const statusLabels: Record<ShipmentStatus, string> = {
  pending: "Pending",
  "in-transit": "In Transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function ShipmentsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const loadShipments = async () => {
      setLoading(true);
      setError("");
      setNextCursor(null);
      try {
        const params = new URLSearchParams({ limit: "25" });
        if (filterStatus !== "all") params.set("status", filterStatus);
        if (searchTerm.trim()) params.set("search", searchTerm.trim());
        const response = await fetch(`/api/shipments?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to load shipments");
        }

        setShipments(data.shipments);
        setNextCursor(data.meta?.nextCursor ?? null);
      } catch (loadError) {
        if (!(loadError instanceof Error && loadError.name === "AbortError")) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Failed to load shipments"
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadShipments();
    return () => controller.abort();
  }, [filterStatus, searchTerm]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "25", cursor: nextCursor });
      if (filterStatus !== "all") params.set("status", filterStatus);
      if (searchTerm.trim()) params.set("search", searchTerm.trim());
      const response = await fetch(`/api/shipments?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load shipments");
      }
      setShipments((current) => [...current, ...data.shipments]);
      setNextCursor(data.meta?.nextCursor ?? null);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Failed to load shipments"
      );
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
      >
        <h1 className="text-3xl font-bold gradient-text">My Shipments</h1>
        <Link href="/dashboard/shipments/new">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="px-6 py-3 bg-gradient-to-r from-primary-600 to-primary-700 text-white rounded-lg font-semibold shadow-lg flex items-center space-x-2"
        >
          <FaPlus />
          <span>New Shipment</span>
        </motion.button>
        </Link>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="glass-effect p-6 rounded-2xl"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-400" />
            <input
              type="text"
              placeholder="Search by tracking number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>
          <div className="relative">
            <FaFilter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-400" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent appearance-none"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="in-transit">In Transit</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </motion.div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg">
          {error}
        </div>
      )}

      {loading && (
        <div className="text-center py-12 text-gray-600 dark:text-gray-300">
          Loading shipments...
        </div>
      )}

      {!loading && !error && shipments.length === 0 && (
        <div className="glass-effect p-8 rounded-2xl text-center text-gray-600 dark:text-gray-300">
          No shipments match your filters.
        </div>
      )}

      {/* Shipments List */}
      <div className="grid gap-6">
        {shipments.map((shipment, index) => (
          <motion.div
            key={shipment.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + index * 0.1 }}
            whileHover={{ scale: 1.02 }}
            className="glass-effect p-6 rounded-2xl"
          >
            <Link
              href={`/dashboard/shipments/${shipment.id}`}
              className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-4"
            >
              <div>
                <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-2">
                  {shipment.trackingNumber}
                </h3>
                <div className="flex flex-col sm:flex-row sm:space-x-6 space-y-2 sm:space-y-0 text-sm text-gray-600 dark:text-gray-300">
                  <div>
                    <span className="font-semibold">Origin:</span>{" "}
                    {shipment.origin}
                  </div>
                  <div>
                    <span className="font-semibold">Destination:</span>{" "}
                    {shipment.destination}
                  </div>
                  <div>
                    <span className="font-semibold">Weight:</span>{" "}
                    {shipment.weight} kg
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-4 mt-4 lg:mt-0">
                <span
                  className={`px-4 py-2 rounded-full text-sm font-semibold ${statusStyles[shipment.status]}`}
                >
                  {statusLabels[shipment.status]}
                </span>
                <div className="text-right">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Est. Delivery</p>
                  <p className="font-semibold text-gray-800 dark:text-gray-100">
                    {shipment.estimatedDelivery
                      ? new Date(
                          shipment.estimatedDelivery
                        ).toLocaleDateString()
                      : "Not set"}
                  </p>
                </div>
              </div>
            </Link>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-gray-600 dark:text-gray-300">
                <span>Progress</span>
                <span className="font-semibold">
                  {getShipmentProgress(shipment.status)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${getShipmentProgress(shipment.status)}%`,
                  }}
                  transition={{ delay: 0.5 + index * 0.1, duration: 1 }}
                  className="bg-gradient-to-r from-primary-500 to-primary-600 h-3 rounded-full"
                />
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      {nextCursor && !loading && (
        <div className="text-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="px-6 py-3 bg-primary-100 dark:bg-primary-800/40 text-primary-700 dark:text-primary-300 rounded-lg font-semibold disabled:opacity-60"
          >
            {loadingMore ? "Loading..." : "Load more shipments"}
          </button>
        </div>
      )}
    </div>
  );
}
