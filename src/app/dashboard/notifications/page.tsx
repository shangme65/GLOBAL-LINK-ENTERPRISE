"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { FaBell, FaCheck, FaInfoCircle, FaExclamationTriangle, FaCheckCircle } from "react-icons/fa";

type Notification = {
  id: string;
  type: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pushStatus, setPushStatus] = useState("");

  useEffect(() => {
    const loadNotifications = async () => {
      try {
        const response = await fetch("/api/notifications");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to load notifications");
        }

        setNotifications(data.notifications);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load notifications"
        );
      } finally {
        setLoading(false);
      }
    };

    loadNotifications();
  }, []);

  const markAllRead = async () => {
    try {
      const response = await fetch("/api/notifications", { method: "PATCH" });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to mark notifications as read");
      }

      setNotifications((current) =>
        current.map((notification) => ({ ...notification, read: true }))
      );
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Failed to mark notifications as read"
      );
    }
  };

  const enablePush = async () => {
    setError("");
    setPushStatus("");

    try {
      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (!publicKey) {
        throw new Error("Push notifications are not configured");
      }

      const permission = await window.Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error("Push notification permission was denied");
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(
          atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")),
          (character) => character.charCodeAt(0)
        ),
      });
      const subscriptionData = subscription.toJSON();

      const response = await fetch("/api/notifications/push-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subscriptionData.endpoint,
          keys: subscriptionData.keys,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to enable push notifications");
      }

      setPushStatus("Browser push notifications enabled");
    } catch (pushError) {
      setError(
        pushError instanceof Error
          ? pushError.message
          : "Failed to enable push notifications"
      );
    }
  };

  const notificationStyles = {
    success: {
      icon: <FaCheckCircle />,
      color: "from-green-500 to-emerald-500",
    },
    warning: {
      icon: <FaExclamationTriangle />,
      color: "from-yellow-500 to-orange-500",
    },
    error: {
      icon: <FaExclamationTriangle />,
      color: "from-red-500 to-rose-500",
    },
    info: {
      icon: <FaInfoCircle />,
      color: "from-blue-500 to-cyan-500",
    },
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-between items-center"
      >
        <h1 className="text-3xl font-bold gradient-text">Notifications</h1>
        <motion.button
          onClick={markAllRead}
          disabled={notifications.every((notification) => notification.read)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="px-4 py-2 text-primary-600 dark:text-primary-300 hover:bg-primary-50 dark:hover:bg-primary-800/40 rounded-lg flex items-center space-x-2 transition-colors"
        >
          <FaCheck />
          <span>Mark all as read</span>
        </motion.button>
        <motion.button
          type="button"
          onClick={enablePush}
          className="px-4 py-2 text-primary-600 dark:text-primary-300 hover:bg-primary-50 dark:hover:bg-primary-800/40 rounded-lg"
        >
          Enable push
        </motion.button>
      </motion.div>

      {error && (
        <p className="p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg">
          {error}
        </p>
      )}

      {pushStatus && (
        <p className="p-4 bg-green-50 dark:bg-green-900/40 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 rounded-lg">
          {pushStatus}
        </p>
      )}

      {loading && <p className="text-gray-600 dark:text-gray-300">Loading notifications...</p>}

      {/* Notifications List */}
      <div className="space-y-4">
        {notifications.map((notification, index) => {
          const style =
            notificationStyles[
              notification.type as keyof typeof notificationStyles
            ] || notificationStyles.info;

          return (
          <motion.div
            key={notification.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{ x: 5 }}
            className={`glass-effect p-6 rounded-2xl cursor-pointer ${
              !notification.read ? "border-l-4 border-primary-500" : ""
            }`}
          >
            <div className="flex items-start space-x-4">
              <div
                className={`p-3 rounded-xl bg-gradient-to-br ${style.color} text-white flex-shrink-0`}
              >
                <div className="w-6 h-6">{style.icon}</div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start mb-2">
                  <h3
                    className={`font-semibold text-gray-800 dark:text-gray-100 ${
                      !notification.read ? "font-bold" : ""
                    }`}
                  >
                    {notification.title}
                  </h3>
                  <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap ml-4">
                    {new Date(notification.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-gray-600 dark:text-gray-300 text-sm">{notification.message}</p>
              </div>
              {!notification.read && (
                <div className="w-3 h-3 bg-primary-600 rounded-full flex-shrink-0 mt-2"></div>
              )}
            </div>
          </motion.div>
          );
        })}
      </div>

      {/* Empty State (if no notifications) */}
      {!loading && notifications.length === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-effect p-12 rounded-2xl text-center"
        >
          <FaBell className="w-16 h-16 text-gray-400 dark:text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-700 dark:text-gray-200 mb-2">
            No notifications
          </h3>
          <p className="text-gray-500 dark:text-gray-400">
            You&apos;re all caught up! Check back later for updates.
          </p>
        </motion.div>
      )}
    </div>
  );
}
