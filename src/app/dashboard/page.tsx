"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  FaShippingFast,
  FaBoxOpen,
  FaTruck,
  FaCheckCircle,
} from "react-icons/fa";
import { getShipmentProgress, ShipmentStatus } from "@/lib/shipments";

type Shipment = {
  id: string;
  trackingNumber: string;
  destination: string;
  status: ShipmentStatus;
};

const statusStyles: Record<ShipmentStatus, string> = {
  pending: "text-yellow-600 bg-yellow-100",
  "in-transit": "text-blue-600 bg-blue-100",
  delivered: "text-green-600 bg-green-100",
  cancelled: "text-red-600 bg-red-100",
};

const statusLabels: Record<ShipmentStatus, string> = {
  pending: "Pending",
  "in-transit": "In Transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function DashboardPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadShipments = async () => {
      try {
        const response = await fetch("/api/shipments");
        const data = await response.json();

        if (response.ok) {
          setShipments(data.shipments);
        } else {
          throw new Error(data.error || "Failed to load shipments");
        }
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load shipments"
        );
      } finally {
        setLoading(false);
      }
    };

    loadShipments();
  }, []);

  const activeShipments = shipments.filter(
    (shipment) =>
      shipment.status === "pending" ||
      shipment.status === "in-transit"
  ).length;
  const pendingShipments = shipments.filter(
    (shipment) => shipment.status === "pending"
  ).length;
  const inTransitShipments = shipments.filter(
    (shipment) => shipment.status === "in-transit"
  ).length;
  const deliveredShipments = shipments.filter(
    (shipment) => shipment.status === "delivered"
  ).length;

  const stats = [
    {
      label: "Active Shipments",
      value: activeShipments,
      icon: <FaShippingFast className="w-8 h-8" />,
      color: "from-blue-500 to-cyan-500",
    },
    {
      label: "Pending Pickups",
      value: pendingShipments,
      icon: <FaBoxOpen className="w-8 h-8" />,
      color: "from-purple-500 to-pink-500",
    },
    {
      label: "In Transit",
      value: inTransitShipments,
      icon: <FaTruck className="w-8 h-8" />,
      color: "from-orange-500 to-red-500",
    },
    {
      label: "Delivered",
      value: deliveredShipments,
      icon: <FaCheckCircle className="w-8 h-8" />,
      color: "from-green-500 to-emerald-500",
    },
  ];

  const recentShipments = shipments.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{ y: -5 }}
            className="glass-effect p-6 rounded-2xl"
          >
            <div className="flex items-start justify-between mb-4">
              <div
                className={`p-3 rounded-xl bg-gradient-to-br ${stat.color} text-white`}
              >
                {stat.icon}
              </div>
            </div>
            <h3 className="text-3xl font-bold text-gray-800 mb-1">
              {stat.value}
            </h3>
            <p className="text-gray-600 text-sm">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Recent Shipments */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="glass-effect p-6 rounded-2xl"
      >
        <h2 className="text-2xl font-bold gradient-text mb-6">
          Recent Shipments
        </h2>
        <div className="space-y-4">
          {error && (
            <p className="text-red-700 bg-red-50 border border-red-200 p-4 rounded-lg">
              {error}
            </p>
          )}
          {loading && (
            <p className="text-gray-600">Loading shipments...</p>
          )}
          {!loading && recentShipments.length === 0 && (
            <p className="text-gray-600">No shipments have been created yet.</p>
          )}
          {recentShipments.map((shipment, index) => (
            <motion.div
              key={shipment.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + index * 0.1 }}
              whileHover={{ x: 5 }}
              className="p-4 border border-gray-200 rounded-xl hover:shadow-md transition-all cursor-pointer"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-800 mb-1">
                    {shipment.trackingNumber}
                  </h3>
                  <p className="text-sm text-gray-600">{shipment.destination}</p>
                </div>
                <span
                  className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${statusStyles[shipment.status]} mt-2 sm:mt-0`}
                >
                  {statusLabels[shipment.status]}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${getShipmentProgress(shipment.status)}%`,
                  }}
                  transition={{ delay: 0.7 + index * 0.1, duration: 0.8 }}
                  className="bg-gradient-to-r from-primary-500 to-primary-600 h-2 rounded-full"
                />
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-6"
      >
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="glass-effect p-6 rounded-2xl text-left group"
        >
          <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center text-white mb-4 group-hover:scale-110 transition-transform">
            <FaShippingFast className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-gray-800 mb-2">New Shipment</h3>
          <p className="text-sm text-gray-600">Create a new shipment request</p>
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="glass-effect p-6 rounded-2xl text-left group"
        >
          <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center text-white mb-4 group-hover:scale-110 transition-transform">
            <FaTruck className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-gray-800 mb-2">Track Shipment</h3>
          <p className="text-sm text-gray-600">Track your shipment status</p>
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="glass-effect p-6 rounded-2xl text-left group"
        >
          <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-500 rounded-xl flex items-center justify-center text-white mb-4 group-hover:scale-110 transition-transform">
            <FaCheckCircle className="w-6 h-6" />
          </div>
          <h3 className="font-semibold text-gray-800 mb-2">View Reports</h3>
          <p className="text-sm text-gray-600">Access shipping reports</p>
        </motion.button>
      </motion.div>
    </div>
  );
}
