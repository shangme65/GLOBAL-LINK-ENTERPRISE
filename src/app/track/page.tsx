"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { FaSearch, FaShippingFast } from "react-icons/fa";
import { ShipmentStatus } from "@/lib/shipments";
import { translate } from "@/lib/i18n";
import { useLocale } from "@/lib/use-locale";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

type TrackingEvent = {
  id: string;
  status: ShipmentStatus;
  location: string;
  description: string;
  timestamp: string;
};

type TrackedShipment = {
  trackingNumber: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimatedDelivery: string | null;
  actualDelivery: string | null;
  deliveryProof: string | null;
  deliveryException: string | null;
  trackingHistory: TrackingEvent[];
};

function formatDate(value: string | null) {
  if (!value) {
    return "Not available";
  }

  return new Date(value).toLocaleDateString();
}
export default function TrackPage() {
  const locale = useLocale();
  const [trackingNumber, setTrackingNumber] = useState("");
  const [shipment, setShipment] = useState<TrackedShipment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const statusLabels: Record<ShipmentStatus, string> = {
    pending: translate(locale, "pending"),
    "in-transit": translate(locale, "inTransit"),
    delivered: translate(locale, "delivered"),
    cancelled: translate(locale, "cancelled"),
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedNumber = trackingNumber.trim().toUpperCase();

    if (!normalizedNumber) {
      setError("Enter a tracking number");
      return;
    }

    setLoading(true);
    setError("");
    setShipment(null);

    try {
      const response = await fetch(
        `/api/tracking/${encodeURIComponent(normalizedNumber)}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Shipment not found");
      }

      setShipment(data.shipment);
    } catch (lookupError) {
      setError(
        lookupError instanceof Error
          ? lookupError.message
          : "Unable to find shipment"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 px-4 py-12 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-primary-600 dark:text-primary-300 font-semibold"
          >
            <FaShippingFast />
            Global Link
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="glass-effect p-6 sm:p-10 rounded-2xl">
          <h1 className="text-3xl sm:text-4xl font-bold gradient-text mb-3">
            {translate(locale, "trackYourShipment")}
          </h1>
          <p className="text-gray-600 dark:text-gray-300 mb-8">
            {translate(locale, "trackDescription")}
          </p>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-400" />
              <input
                value={trackingNumber}
                onChange={(event) => setTrackingNumber(event.target.value)}
                placeholder="Example: GL-2026-ABC123"
                className="w-full pl-11 pr-4 py-4 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-4 bg-primary-600 text-white rounded-lg font-semibold disabled:bg-gray-400"
            >
              {loading
                ? translate(locale, "lookingUp")
                : translate(locale, "trackShipment")}
            </button>
          </form>

          {error && (
            <p className="mt-4 p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg">
              {error}
            </p>
          )}

          {shipment && (
            <section className="mt-10 border-t border-gray-200 dark:border-gray-700 pt-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {translate(locale, "trackingNumber")}
                  </p>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                    {shipment.trackingNumber}
                  </h2>
                </div>
                <span className="px-4 py-2 rounded-full bg-primary-100 dark:bg-primary-800/40 text-primary-700 dark:text-primary-300 font-semibold self-start">
                  {statusLabels[shipment.status]}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 mb-8">
                <div className="p-4 bg-gray-50 dark:bg-gray-950 rounded-lg">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {translate(locale, "origin")}
                  </p>
                  <p className="font-semibold text-gray-800 dark:text-gray-100">{shipment.origin}</p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-950 rounded-lg">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {translate(locale, "destination")}
                  </p>
                  <p className="font-semibold text-gray-800 dark:text-gray-100">
                    {shipment.destination}
                  </p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-950 rounded-lg">
                  <p className="text-sm text-gray-500 dark:text-gray-400">Current location</p>
                  <p className="font-semibold text-gray-800 dark:text-gray-100">
                    {shipment.trackingHistory[0]?.location || "Not available"}
                  </p>
                </div>
                <div className="p-4 bg-gray-50 dark:bg-gray-950 rounded-lg">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {shipment.status === "delivered"
                      ? "Actual delivery"
                      : "Estimated delivery"}
                  </p>
                  <p className="font-semibold text-gray-800 dark:text-gray-100">
                    {formatDate(
                      shipment.status === "delivered"
                        ? shipment.actualDelivery
                        : shipment.estimatedDelivery
                    )}
                  </p>
                </div>
              </div>

              {shipment.status === "pending" && (
                <div className="mb-8 p-4 bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-800 rounded-lg">
                  <p className="font-semibold text-amber-900 dark:text-amber-200">
                    Tracking is not active yet
                  </p>
                  <p className="text-amber-800 dark:text-amber-200">
                    This shipment has been created. Tracking updates will appear
                    after the carrier accepts it.
                  </p>
                </div>
              )}

              {shipment.deliveryException && (
                <div className="mb-8 p-4 bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-800 rounded-lg">
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
                    Delivery exception
                  </p>
                  <p className="text-amber-900 dark:text-amber-200">{shipment.deliveryException}</p>
                </div>
              )}

              {shipment.deliveryProof && (
                <div className="mb-8 p-4 bg-green-50 dark:bg-green-900/40 border border-green-200 dark:border-green-800 rounded-lg">
                  <p className="text-sm font-semibold text-green-800 dark:text-green-200">
                    Delivery proof
                  </p>
                  <a
                    href={shipment.deliveryProof}
                    target="_blank"
                    rel="noreferrer"
                    className="text-green-700 dark:text-green-300 underline"
                  >
                    View delivery proof
                  </a>
                </div>
              )}

              <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-5">
                {translate(locale, "trackingHistory")}
              </h3>
              <div className="space-y-0">
                {shipment.trackingHistory.length === 0 && (
                  <p className="text-gray-600 dark:text-gray-300">
                    No tracking events are available yet.
                  </p>
                )}
                {shipment.trackingHistory.map((event, index) => (
                  <div key={event.id} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-4 h-4 rounded-full bg-primary-600 mt-1" />
                      {index < shipment.trackingHistory.length - 1 && (
                        <div className="w-px flex-1 bg-gray-300 dark:bg-gray-600" />
                      )}
                    </div>
                    <div className="pb-6">
                      <p className="font-semibold text-gray-900 dark:text-gray-100">
                        {statusLabels[event.status]}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        {event.location} · {event.description}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {new Date(event.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
