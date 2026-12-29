"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ShipmentStatus } from "@/lib/shipments";

type TrackingEvent = {
  id: string;
  status: ShipmentStatus;
  location: string;
  description: string;
  timestamp: string;
};

type Shipment = {
  id: string;
  trackingNumber: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  weight: number;
  dimensions: string;
  description: string | null;
  carrier: string;
  service: string;
  carrierReference: string | null;
  labelData: string | null;
  quotedAmount: number | null;
  payment: {
    id: string;
    status: string;
    amount: number;
    currency: string;
    receiptUrl: string | null;
  } | null;
  estimatedDelivery: string | null;
  actualDelivery: string | null;
  trackingHistory: TrackingEvent[];
};

const statusLabels: Record<ShipmentStatus, string> = {
  pending: "Pending",
  "in-transit": "In Transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const paymentMessages: Record<string, string> = {
  processing: "We received your payment and are waiting for network confirmation.",
  underpaid:
    "The amount received was less than the price. Please contact support before sending more.",
  review: "We are reviewing your payment. Please don't pay again.",
};

export default function ShipmentDetailPage() {
  const params = useParams<{ id: string }>();
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [pickupWindow, setPickupWindow] = useState("09:00-12:00");
  const [returnedFromPayment, setReturnedFromPayment] = useState(false);
  const [claimType, setClaimType] = useState("damaged");
  const [claimDescription, setClaimDescription] = useState("");

  useEffect(() => {
    setReturnedFromPayment(
      new URLSearchParams(window.location.search).get("payment") === "success"
    );
  }, []);

  useEffect(() => {
    const loadShipment = async () => {
      try {
        const response = await fetch(`/api/shipments/${params.id}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to load shipment");
        }

        setShipment(data.shipment);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load shipment"
        );
      } finally {
        setLoading(false);
      }
    };

    loadShipment();
  }, [params.id]);

  const generateLabel = async () => {
    setError("");
    setActionMessage("");

    try {
      const response = await fetch(
        `/api/shipments/${params.id}/label`,
        { method: "POST" }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to generate label");
      }

      setShipment((current) =>
        current
          ? {
              ...current,
              carrierReference: data.label.reference,
              labelData: data.label.labelData,
            }
          : current
      );
      setActionMessage("Shipping label generated");
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Failed to generate label"
      );
    }
  };

  const downloadLabel = () => {
    window.location.href = `/api/shipments/${params.id}/label`;
  };

  const cancelShipment = async () => {
    setError("");
    setActionMessage("");

    try {
      const response = await fetch(
        `/api/shipments/${params.id}/cancel`,
        { method: "POST" }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to cancel shipment");
      }

      setShipment((current) =>
        current ? { ...current, status: "cancelled" } : current
      );
      setActionMessage("Shipment cancelled");
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Failed to cancel shipment"
      );
    }
  };

  const schedulePickup = async () => {
    setError("");
    setActionMessage("");

    try {
      const response = await fetch(
        `/api/shipments/${params.id}/pickup`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pickupDate: new Date(`${pickupDate}T12:00:00`).toISOString(),
            pickupWindow,
          }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to schedule pickup");
      }

      setActionMessage(`Pickup scheduled: ${data.confirmation}`);
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Failed to schedule pickup"
      );
    }
  };

  const startCheckout = async () => {
    setError("");
    setActionMessage("");

    try {
      const response = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shipmentId: params.id }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to start checkout");
      }

      window.location.href = data.checkoutUrl;
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Failed to start checkout"
      );
    }
  };

  const submitClaim = async () => {
    setError("");
    setActionMessage("");

    try {
      const response = await fetch("/api/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shipmentId: params.id,
          type: claimType,
          description: claimDescription,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to submit claim");
      }

      setClaimDescription("");
      setActionMessage("Claim submitted");
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Failed to submit claim"
      );
    }
  };

  if (loading) {
    return <p className="text-gray-600 dark:text-gray-300">Loading shipment...</p>;
  }

  if (error || !shipment) {
    return (
      <div className="p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg">
        {error || "Shipment not found"}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/shipments"
        className="text-primary-600 dark:text-primary-300 font-semibold"
      >
        Back to shipments
      </Link>

      <div className="glass-effect p-6 rounded-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">Tracking number</p>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
              {shipment.trackingNumber}
            </h1>
          </div>
          <span className="px-4 py-2 rounded-full bg-primary-100 dark:bg-primary-800/40 text-primary-700 dark:text-primary-300 font-semibold self-start">
            {statusLabels[shipment.status]}
          </span>
        </div>

        <dl className="grid sm:grid-cols-2 gap-4">
          <div>
            <dt className="text-sm text-gray-500 dark:text-gray-400">Origin</dt>
            <dd className="font-semibold">{shipment.origin}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500 dark:text-gray-400">Destination</dt>
            <dd className="font-semibold">{shipment.destination}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500 dark:text-gray-400">Weight</dt>
            <dd className="font-semibold">{shipment.weight} kg</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500 dark:text-gray-400">Dimensions</dt>
            <dd className="font-semibold">{shipment.dimensions}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500 dark:text-gray-400">Carrier</dt>
            <dd className="font-semibold">{shipment.carrier}</dd>
          </div>
          <div>
            <dt className="text-sm text-gray-500 dark:text-gray-400">Service</dt>
            <dd className="font-semibold">{shipment.service}</dd>
          </div>
        </dl>
      </div>

      <div className="glass-effect p-6 rounded-2xl space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Carrier actions</h2>
        {error && (
          <p className="p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg">
            {error}
          </p>
        )}
        {actionMessage && (
          <p className="p-4 bg-green-50 dark:bg-green-900/40 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 rounded-lg">
            {actionMessage}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={generateLabel}
            className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold"
          >
            Generate label
          </button>
          {shipment.labelData && (
            <button
              type="button"
              onClick={downloadLabel}
              className="px-5 py-3 bg-primary-100 dark:bg-primary-800/40 text-primary-700 dark:text-primary-300 rounded-lg font-semibold"
            >
              Download label
            </button>
          )}
          {shipment.status !== "delivered" &&
            shipment.status !== "cancelled" && (
              <button
                type="button"
                onClick={cancelShipment}
                className="px-5 py-3 bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg font-semibold"
              >
                Cancel shipment
              </button>
            )}
        </div>

        <div className="glass-effect p-6 rounded-2xl space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Payment</h2>
          {shipment.payment?.status === "paid" ? (
            <div className="space-y-3">
              <p className="text-green-700 dark:text-green-300 font-semibold">
                Paid {(shipment.payment.amount / 100).toFixed(2)}{" "}
                {shipment.payment.currency.toUpperCase()}
              </p>
              {shipment.payment.receiptUrl && (
                <a
                  href={shipment.payment.receiptUrl}
                  className="inline-block px-5 py-3 bg-primary-100 dark:bg-primary-800/40 text-primary-700 dark:text-primary-300 rounded-lg font-semibold"
                >
                  Download receipt
                </a>
              )}
            </div>
          ) : shipment.payment && paymentMessages[shipment.payment.status] ? (
            <p className="text-gray-700 dark:text-gray-200">
              {paymentMessages[shipment.payment.status]}
            </p>
          ) : shipment.status === "cancelled" ? (
            <p className="text-gray-700 dark:text-gray-200">
              This shipment was cancelled.
            </p>
          ) : (
            <>
              {shipment.quotedAmount !== null && (
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  USD {(shipment.quotedAmount / 100).toFixed(2)}
                </p>
              )}
              {returnedFromPayment && (
                <p className="text-gray-700 dark:text-gray-200">
                  If you have already paid, please don&apos;t pay again. It can take
                  a while for the network to confirm it. Refresh this page to
                  check.
                </p>
              )}
              <button
                type="button"
                onClick={startCheckout}
                className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold"
              >
                Pay with crypto
              </button>
            </>
          )}
        </div>

        <div className="glass-effect p-6 rounded-2xl space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Submit a claim</h2>
          <select
            value={claimType}
            onChange={(event) => setClaimType(event.target.value)}
            className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="damaged">Damaged shipment</option>
            <option value="lost">Lost shipment</option>
            <option value="delayed">Delayed shipment</option>
            <option value="other">Other issue</option>
          </select>
          <textarea
            value={claimDescription}
            onChange={(event) => setClaimDescription(event.target.value)}
            placeholder="Describe the issue in at least 10 characters"
            rows={4}
            className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <button
            type="button"
            onClick={submitClaim}
            disabled={claimDescription.trim().length < 10}
            className="px-5 py-3 bg-orange-600 text-white rounded-lg font-semibold disabled:bg-gray-400"
          >
            Submit claim
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
          <input
            type="date"
            required
            value={pickupDate}
            onChange={(event) => setPickupDate(event.target.value)}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <select
            value={pickupWindow}
            onChange={(event) => setPickupWindow(event.target.value)}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="09:00-12:00">09:00-12:00</option>
            <option value="12:00-17:00">12:00-17:00</option>
            <option value="17:00-20:00">17:00-20:00</option>
          </select>
          <button
            type="button"
            onClick={schedulePickup}
            disabled={!pickupDate}
            className="px-5 py-3 bg-green-600 text-white rounded-lg font-semibold disabled:bg-gray-400"
          >
            Schedule pickup
          </button>
        </div>
      </div>

      <div className="glass-effect p-6 rounded-2xl">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-6">
          Tracking history
        </h2>
        <div>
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
      </div>
    </div>
  );
}
