"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Address = {
  id: string;
  label: string;
  type: "sender" | "recipient";
  name: string;
  company?: string | null;
  phone?: string | null;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

type AddressForm = Omit<
  Address,
  "id" | "label" | "company" | "phone" | "line2"
> & {
  label: string;
  company: string;
  phone: string;
  line2: string;
};

const emptyAddress = (type: "sender" | "recipient"): AddressForm => ({
  label: "",
  type,
  name: "",
  company: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
});

function formatAddress(address: AddressForm) {
  return [
    address.name,
    address.line1,
    address.line2,
    `${address.city}, ${address.state} ${address.postalCode}`,
    address.country,
  ]
    .filter(Boolean)
    .join(", ");
}

function AddressFields({
  title,
  value,
  onChange,
}: {
  title: string;
  value: AddressForm;
  onChange: (value: AddressForm) => void;
}) {
  const update = (field: keyof AddressForm, fieldValue: string) =>
    onChange({ ...value, [field]: fieldValue });

  return (
    <fieldset className="space-y-4">
      <legend className="text-xl font-bold text-gray-900 dark:text-gray-100">{title}</legend>
      <div className="grid sm:grid-cols-2 gap-4">
        <input
          required
          value={value.label}
          onChange={(event) => update("label", event.target.value)}
          placeholder="Address label"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          required
          value={value.name}
          onChange={(event) => update("name", event.target.value)}
          placeholder="Full name"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          value={value.company}
          onChange={(event) => update("company", event.target.value)}
          placeholder="Company (optional)"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          value={value.phone}
          onChange={(event) => update("phone", event.target.value)}
          placeholder="Phone (optional)"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          required
          value={value.line1}
          onChange={(event) => update("line1", event.target.value)}
          placeholder="Street address"
          className="sm:col-span-2 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          value={value.line2}
          onChange={(event) => update("line2", event.target.value)}
          placeholder="Apartment or suite (optional)"
          className="sm:col-span-2 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          required
          value={value.city}
          onChange={(event) => update("city", event.target.value)}
          placeholder="City"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          required
          value={value.state}
          onChange={(event) => update("state", event.target.value)}
          placeholder="State or province"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          required
          value={value.postalCode}
          onChange={(event) => update("postalCode", event.target.value)}
          placeholder="Postal code"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          required
          value={value.country}
          onChange={(event) => update("country", event.target.value)}
          placeholder="Country"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
      </div>
    </fieldset>
  );
}

export default function NewShipmentPage() {
  const router = useRouter();
  const creationKeyRef = useRef<string | null>(null);
  const [sender, setSender] = useState<AddressForm>(emptyAddress("sender"));
  const [recipient, setRecipient] = useState<AddressForm>(
    emptyAddress("recipient")
  );
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [weight, setWeight] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [description, setDescription] = useState("");
  const [declaredValue, setDeclaredValue] = useState("0");
  const [carrier, setCarrier] = useState("global-link");
  const [service, setService] = useState("standard");
  const [customsRequired, setCustomsRequired] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const [insuranceSelected, setInsuranceSelected] = useState(false);
  const [customsDocuments, setCustomsDocuments] = useState("");
  const [saveAddresses, setSaveAddresses] = useState(true);
  const [quote, setQuote] = useState<{
    total: number;
    currency: string;
    estimatedDays: number;
    base: number;
    distanceAdjustment: number;
    serviceAdjustment: number;
    insurance: number;
  } | null>(null);
  const [quoteSignature, setQuoteSignature] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const currentQuoteInput = {
    origin: formatAddress(sender),
    destination: formatAddress(recipient),
    weight: Number(weight),
    dimensions,
    carrier,
    service,
    declaredValue: Number(declaredValue),
    insuranceSelected,
  };
  const currentQuoteSignature = JSON.stringify(currentQuoteInput);
  const quoteIsCurrent = Boolean(quote && quoteSignature === currentQuoteSignature);

  useEffect(() => {
    fetch("/api/addresses")
      .then((response) => response.json())
      .then((data) => setSavedAddresses(data.addresses || []))
      .catch(() => setSavedAddresses([]));
  }, []);

  const applySavedAddress = (
    address: Address,
    target: "sender" | "recipient"
  ) => {
    const selected = {
      label: address.label,
      type: address.type,
      name: address.name,
      company: address.company || "",
      phone: address.phone || "",
      line1: address.line1,
      line2: address.line2 || "",
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
    };

    if (target === "sender") setSender(selected);
    else setRecipient(selected);
  };

  const getQuote = async () => {
    setError("");
    setQuote(null);

    try {
      const addressResponses = await Promise.all([
        fetch("/api/addresses/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(sender),
        }),
        fetch("/api/addresses/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(recipient),
        }),
      ]);
      const validatedAddresses = await Promise.all(
        addressResponses.map((response) => response.json())
      );
      const invalidAddress = validatedAddresses.find(
        (result) => !result.valid
      );
      if (invalidAddress) {
        throw new Error(
          invalidAddress.issues?.[0] ||
            invalidAddress.error ||
            "Address validation failed"
        );
      }

      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentQuoteInput),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to calculate quote");
      }

      setQuote(data.quote);
      setQuoteSignature(currentQuoteSignature);
    } catch (quoteError) {
      setError(
        quoteError instanceof Error
          ? quoteError.message
          : "Unable to calculate quote"
      );
    }
  };

  const createShipment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      if (!quoteIsCurrent) {
        throw new Error("Recalculate the quote after changing shipment details");
      }

      if (saveAddresses) {
        const addressResponses = await Promise.all([
          fetch("/api/addresses", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(sender),
          }),
          fetch("/api/addresses", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(recipient),
          }),
        ]);
        const failedAddress = addressResponses.find(
          (response) => !response.ok
        );

        if (failedAddress) {
          const failedData = await failedAddress.json();
          throw new Error(failedData.error || "Unable to save address");
        }
      }

      const estimatedDelivery = new Date();
      estimatedDelivery.setDate(
        estimatedDelivery.getDate() + (quote?.estimatedDays || 5)
      );

      const response = await fetch("/api/shipments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": creationKeyRef.current ??= crypto.randomUUID(),
        },
        body: JSON.stringify({
          origin: formatAddress(sender),
          destination: formatAddress(recipient),
          weight: Number(weight),
          dimensions,
          description,
          carrier,
          service,
          declaredValue: Number(declaredValue),
          customsRequired,
          quantity: Number(quantity),
          insuranceSelected,
          customsDocuments: customsRequired
            ? customsDocuments
                .split(",")
                .map((document) => document.trim())
                .filter(Boolean)
            : [],
          estimatedDelivery: estimatedDelivery.toISOString(),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create shipment");
      }

      router.push(`/dashboard/shipments/${data.shipment.id}`);
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Unable to create shipment"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={createShipment} className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold gradient-text">New Shipment</h1>
        <Link href="/dashboard/shipments" className="text-primary-600 dark:text-primary-300">
          Cancel
        </Link>
      </div>

      {savedAddresses.length > 0 && (
        <div className="glass-effect p-6 rounded-2xl grid sm:grid-cols-2 gap-4">
          <select
            onChange={(event) => {
              const address = savedAddresses.find(
                (item) => item.id === event.target.value
              );
              if (address) applySavedAddress(address, "sender");
            }}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="">Use a saved sender address</option>
            {savedAddresses
              .filter((address) => address.type === "sender")
              .map((address) => (
                <option key={address.id} value={address.id}>
                  {address.label}
                </option>
              ))}
          </select>
          <select
            onChange={(event) => {
              const address = savedAddresses.find(
                (item) => item.id === event.target.value
              );
              if (address) applySavedAddress(address, "recipient");
            }}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="">Use a saved recipient address</option>
            {savedAddresses
              .filter((address) => address.type === "recipient")
              .map((address) => (
                <option key={address.id} value={address.id}>
                  {address.label}
                </option>
              ))}
          </select>
        </div>
      )}

      <div className="glass-effect p-6 rounded-2xl">
        <AddressFields title="Sender" value={sender} onChange={setSender} />
      </div>
      <div className="glass-effect p-6 rounded-2xl">
        <AddressFields
          title="Recipient"
          value={recipient}
          onChange={setRecipient}
        />
      </div>

      <div className="glass-effect p-6 rounded-2xl space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Package</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <input
            required
            type="number"
            min="0.01"
            step="0.01"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            placeholder="Weight in kg"
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <input
            required
            value={dimensions}
            onChange={(event) => setDimensions(event.target.value)}
            placeholder="Dimensions (L x W x H cm)"
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            value={declaredValue}
            onChange={(event) => setDeclaredValue(event.target.value)}
            placeholder="Declared value"
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <input
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder="Package quantity"
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <select
            value={carrier}
            onChange={(event) => setCarrier(event.target.value)}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="global-link">Global Link</option>
            <option value="dhl">DHL</option>
            <option value="fedex">FedEx</option>
            <option value="ups">UPS</option>
            <option value="usps">USPS</option>
          </select>
          <select
            value={service}
            onChange={(event) => setService(event.target.value)}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="standard">Standard</option>
            <option value="express">Express</option>
          </select>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Contents description"
            rows={3}
            className="sm:col-span-2 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
        </div>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={customsRequired}
            onChange={(event) => setCustomsRequired(event.target.checked)}
          />
          International shipment requiring customs
        </label>
        {customsRequired && (
          <input
            value={customsDocuments}
            onChange={(event) => setCustomsDocuments(event.target.value)}
            placeholder="Customs document names (comma separated)"
            className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
        )}
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={insuranceSelected}
            onChange={(event) => setInsuranceSelected(event.target.checked)}
          />
          Add shipment insurance
        </label>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={saveAddresses}
            onChange={(event) => setSaveAddresses(event.target.checked)}
          />
          Save sender and recipient addresses
        </label>
        <button
          type="button"
          onClick={getQuote}
          className="px-5 py-3 bg-primary-100 dark:bg-primary-800/40 text-primary-700 dark:text-primary-300 rounded-lg font-semibold"
        >
          Calculate quote
        </button>
      </div>

      {quote && (
        <div className="glass-effect p-6 rounded-2xl">
          {!quoteIsCurrent && (
            <p className="mb-3 p-3 bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 rounded-lg">
              Shipment details changed. Recalculate this quote before creating the shipment.
            </p>
          )}
          <p className="text-sm text-gray-500 dark:text-gray-400">Estimated quote</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            {quote.currency} {quote.total.toFixed(2)}
          </p>
          <p className="text-gray-600 dark:text-gray-300">
            Estimated delivery in {quote.estimatedDays} days
          </p>
          <dl className="mt-4 grid sm:grid-cols-2 gap-2 text-sm text-gray-700 dark:text-gray-200">
            <div><dt className="inline">Base:</dt> <dd className="inline">{quote.currency} {quote.base.toFixed(2)}</dd></div>
            <div><dt className="inline">Distance:</dt> <dd className="inline">{quote.currency} {quote.distanceAdjustment.toFixed(2)}</dd></div>
            <div><dt className="inline">Service:</dt> <dd className="inline">{quote.currency} {quote.serviceAdjustment.toFixed(2)}</dd></div>
            <div><dt className="inline">Insurance:</dt> <dd className="inline">{quote.currency} {quote.insurance.toFixed(2)}</dd></div>
          </dl>
        </div>
      )}

      {error && (
        <p className="p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || !quoteIsCurrent}
        className="px-6 py-4 bg-primary-600 text-white rounded-lg font-semibold disabled:bg-gray-400"
      >
        {submitting ? "Creating shipment..." : "Create shipment"}
      </button>
    </form>
  );
}
