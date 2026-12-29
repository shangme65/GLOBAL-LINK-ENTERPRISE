"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  FaUserShield,
  FaUsers,
  FaBoxes,
  FaBell,
  FaChartLine,
  FaHome,
  FaSpinner,
  FaCheckCircle,
  FaExclamationTriangle,
} from "react-icons/fa";
import Link from "next/link";
import { isManager, isStaff } from "@/lib/roles";

interface AdminStats {
  totalUsers: number;
  totalShipments: number;
  pendingShipments: number;
  totalNotifications: number;
  openClaims: number;
  paidRevenueCents: number;
}

export default function AdminDashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/login?callbackUrl=/admin/dashboard");
      return;
    }

    if (status === "authenticated") {
      // Check if user is admin
      if (
        !isStaff(session?.user.role)
      ) {
        setLoading(false);
        return;
      }

      // Load admin stats
      loadAdminStats();
    }
  }, [status, session, router]);

  const loadAdminStats = async () => {
    try {
      const response = await fetch("/api/admin/stats");
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (error) {
      console.error("Error loading admin stats:", error);
    } finally {
      setLoading(false);
    }
  };

  // Loading state
  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 dark:from-gray-950 via-white dark:via-gray-900 to-primary-100 dark:to-gray-950">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <FaSpinner className="w-12 h-12 text-primary-600 dark:text-primary-300 animate-spin mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-300">Loading admin dashboard...</p>
        </motion.div>
      </div>
    );
  }

  // Not admin - show access denied page
  if (
    !isStaff(session?.user.role)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 dark:from-gray-950 via-white dark:via-gray-900 to-red-100 dark:to-gray-950 px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full glass-effect p-8 rounded-2xl text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", delay: 0.2 }}
            className="w-20 h-20 bg-red-100 dark:bg-red-900/40 rounded-full flex items-center justify-center mx-auto mb-6"
          >
            <FaUserShield className="w-10 h-10 text-red-600 dark:text-red-300" />
          </motion.div>
          
          <h1 className="text-2xl font-bold mb-4 text-gray-800 dark:text-gray-100">
            Access Denied
          </h1>
          <p className="text-gray-600 dark:text-gray-300 mb-6">
            You do not have permission to access the admin dashboard. This area
            is restricted to staff only.
          </p>
          
          <Link href="/">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="w-full px-6 py-3 bg-gradient-to-r from-primary-600 to-primary-700 text-white rounded-lg font-semibold flex items-center justify-center gap-2"
            >
              <FaHome />
              Go to Home Page
            </motion.button>
          </Link>
        </motion.div>
      </div>
    );
  }

  const staffRole = session?.user.role;

  // Admin dashboard
  const statCards = [
    {
      title: "Total Users",
      value: stats?.totalUsers || 0,
      icon: FaUsers,
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-50 dark:bg-blue-900/40",
    },
    {
      title: "Total Shipments",
      value: stats?.totalShipments || 0,
      icon: FaBoxes,
      color: "from-green-500 to-green-600",
      bgColor: "bg-green-50 dark:bg-green-900/40",
    },
    {
      title: "Pending Shipments",
      value: stats?.pendingShipments || 0,
      icon: FaChartLine,
      color: "from-orange-500 to-orange-600",
      bgColor: "bg-orange-50 dark:bg-orange-900/40",
    },
    {
      title: "Notifications",
      value: stats?.totalNotifications || 0,
      icon: FaBell,
      color: "from-purple-500 to-purple-600",
      bgColor: "bg-purple-50 dark:bg-purple-900/40",
    },
    {
      title: "Open Claims",
      value: stats?.openClaims || 0,
      icon: FaExclamationTriangle,
      color: "from-red-500 to-red-600",
      bgColor: "bg-red-50 dark:bg-red-900/40",
    },
    {
      title: "Paid Revenue",
      value: `$${((stats?.paidRevenueCents || 0) / 100).toFixed(2)}`,
      icon: FaChartLine,
      color: "from-teal-500 to-teal-600",
      bgColor: "bg-teal-50 dark:bg-teal-900/40",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 dark:from-gray-950 via-white dark:via-gray-900 to-primary-100 dark:to-gray-950">
      {/* Header */}
      <div className="glass-effect border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FaUserShield className="w-8 h-8 text-primary-600 dark:text-primary-300" />
              <div>
                <h1 className="text-2xl font-bold gradient-text">
                  Admin Dashboard
                </h1>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Welcome back, {session?.user?.name}
                </p>
              </div>
            </div>
            <Link href="/">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-4 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2"
              >
                <FaHome />
                Home
              </motion.button>
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {statCards.map((card, index) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ y: -5 }}
              className="glass-effect p-6 rounded-2xl"
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-14 h-14 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center`}
                >
                  <card.icon className="w-7 h-7 text-white" />
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-300 mb-1">{card.title}</p>
                  <p className="text-2xl font-bold text-gray-800 dark:text-gray-100">
                    {card.value}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Management Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="glass-effect p-6 rounded-2xl"
          >
            <h2 className="text-xl font-bold mb-4 text-gray-800 dark:text-gray-100">
              Quick Actions
            </h2>
            <div className="space-y-3">
              {isManager(staffRole) && (
              <Link href="/staffs">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaUsers className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Manage Staff</span>
                </button>
              </Link>
              )}
                            <Link href="/admin/shipments">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaBoxes className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Manage Shipments</span>
                </button>
              </Link>
                            <Link href="/admin/claims">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaBell className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Manage Claims</span>
                </button>
              </Link>
              {isManager(staffRole) && (
              <Link href="/admin/payments">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaChartLine className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Manage Payments</span>
                </button>
              </Link>
              )}
                            <Link href="/admin/reports">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaChartLine className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Reports</span>
                </button>
              </Link>
                            <Link href="/admin/webhooks">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaChartLine className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Webhook Deliveries</span>
                </button>
              </Link>
                            <Link href="/admin/reconciliation">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaChartLine className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Reconciliation</span>
                </button>
              </Link>
                            <Link href="/admin/pricing">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaBoxes className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Pricing Rules</span>
                </button>
              </Link>
              {isManager(staffRole) && (
              <Link href="/admin/audit">
                <button className="w-full px-4 py-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-lg text-left hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors flex items-center gap-3">
                  <FaCheckCircle className="text-primary-600 dark:text-primary-300" />
                  <span className="font-medium">Audit Logs</span>
                </button>
              </Link>
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="glass-effect p-6 rounded-2xl"
          >
            <h2 className="text-xl font-bold mb-4 text-gray-800 dark:text-gray-100">
              Recent Activity
            </h2>
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              <FaChartLine className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Activity monitoring coming soon...</p>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
