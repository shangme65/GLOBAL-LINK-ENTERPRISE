"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { COUNTRIES, isCountryCode, STATE_REQUIRED } from "@/lib/countries";
import { ITEM_CATEGORIES } from "@/lib/item-categories";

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

type Quote = {
  service: "standard" | "express";
  currency: string;
  delivery: number;
  insurance: number;
  total: number;
  estimatedDays: number;
  token: string;
};

const serviceNames = { standard: "Standard", express: "Express" };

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
          required={STATE_REQUIRED.includes(value.country)}
          value={value.state}
          onChange={(event) => update("state", event.target.value)}
          placeholder="State or province (if used)"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <input
          value={value.postalCode}
          onChange={(event) => update("postalCode", event.target.value)}
          placeholder="Postal code (if used)"
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        />
        <select
          required
          aria-label={`${title} country`}
          value={value.country}
          onChange={(event) => update("country", event.target.value)}
          className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
        >
          <option value="">Select a country</option>
          {COUNTRIES.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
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
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [declaredValue, setDeclaredValue] = useState("");
  const [service, setService] = useState<Quote["service"]>("standard");
  const [customsRequired, setCustomsRequired] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const [insuranceSelected, setInsuranceSelected] = useState(false);
  const [customsDocuments, setCustomsDocuments] = useState("");
  const [saveAddresses, setSaveAddresses] = useState(true);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [quoting, setQuoting] = useState(false);
  const [quoteSignature, setQuoteSignature] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const currentQuoteInput = {
    sender,
    recipient,
    category,
    weight: Number(weight),
    length: Number(length),
    width: Number(width),
    height: Number(height),
    quantity: Number(quantity),
    declaredValue: Number(declaredValue),
    insuranceSelected,
  };
  const currentQuoteSignature = JSON.stringify(currentQuoteInput);
  const quoteIsCurrent =
    quotes.length > 0 && quoteSignature === currentQuoteSignature;
  const quote = quotes.find((item) => item.service === service);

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
      // Older saved addresses may hold a typed country name.
      country: isCountryCode(address.country) ? address.country : "",
    };

    if (target === "sender") setSender(selected);
    else setRecipient(selected);
  };

  const getQuote = async (form: HTMLFormElement | null) => {
    if (!form?.reportValidity()) return;
    setError("");
    setQuotes([]);
    setQuoting(true);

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

      const received: Quote[] = data.quotes;
      setQuotes(received);
      if (!received.some((item) => item.service === service)) {
        setService(received[0].service);
      }
      setQuoteSignature(currentQuoteSignature);
    } catch (quoteError) {
      setError(
        quoteError instanceof Error
          ? quoteError.message
          : "Unable to calculate quote"
      );
    } finally {
      setQuoting(false);
    }
  };

  const createShipment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      if (!quoteIsCurrent || !quote) {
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

      const response = await fetch("/api/shipments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": creationKeyRef.current ??= crypto.randomUUID(),
        },
        body: JSON.stringify({
          ...currentQuoteInput,
          service,
          quoteToken: quote.token,
          description,
          customsRequired,
          customsDocuments: customsRequired
            ? customsDocuments
                .split(",")
                .map((document) => document.trim())
                .filter(Boolean)
            : [],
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
            placeholder="Total weight in kg"
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <select
            required
            aria-label="What are you sending?"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          >
            <option value="">What are you sending?</option>
            {Object.entries(ITEM_CATEGORIES).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
          <div className="sm:col-span-2 grid grid-cols-3 gap-4">
            <input
              required
              type="number"
              min="0.1"
              step="0.1"
              value={length}
              onChange={(event) => setLength(event.target.value)}
              placeholder="Length (cm)"
              aria-label="Length in cm"
              className="min-w-0 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
            />
            <input
              required
              type="number"
              min="0.1"
              step="0.1"
              value={width}
              onChange={(event) => setWidth(event.target.value)}
              placeholder="Width (cm)"
              aria-label="Width in cm"
              className="min-w-0 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
            />
            <input
              required
              type="number"
              min="0.1"
              step="0.1"
              value={height}
              onChange={(event) => setHeight(event.target.value)}
              placeholder="Height (cm)"
              aria-label="Height in cm"
              className="min-w-0 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
            />
          </div>
          <input
            required
            type="number"
            min="0.01"
            step="0.01"
            value={declaredValue}
            onChange={(event) => setDeclaredValue(event.target.value)}
            placeholder="Value of the contents (USD)"
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <input
            type="number"
            required
            min="1"
            max="20"
            step="1"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder="Number of packages"
            aria-label="Number of packages of this size"
            className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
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
          disabled={quoting}
          onClick={(event) => getQuote(event.currentTarget.form)}
          className="px-5 py-3 bg-primary-100 dark:bg-primary-800/40 text-primary-700 dark:text-primary-300 rounded-lg font-semibold"
        >
          {quoting ? "Getting prices..." : "Calculate quote"}
        </button>
      </div>

      {quotes.length > 0 && (
        <div className="glass-effect p-6 rounded-2xl">
          {!quoteIsCurrent && (
            <p className="mb-3 p-3 bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 rounded-lg">
              Shipment details changed. Recalculate this quote before creating the shipment.
            </p>
          )}
          <fieldset className="grid sm:grid-cols-2 gap-4">
            <legend className="mb-3 text-xl font-bold text-gray-900 dark:text-gray-100">
              Choose your delivery
            </legend>
            {quotes.map((item) => (
              <label
                key={item.service}
                className={`flex gap-3 p-4 border rounded-lg cursor-pointer ${
                  item.service === service
                    ? "border-primary-600 bg-primary-50 dark:border-primary-400 dark:bg-primary-900/30"
                    : "border-gray-300 dark:border-gray-700"
                }`}
              >
                <input
                  type="radio"
                  name="service"
                  value={item.service}
                  checked={item.service === service}
                  onChange={() => setService(item.service)}
                />
                <span>
                  <span className="block font-semibold text-gray-900 dark:text-gray-100">
                    {serviceNames[item.service]}
                  </span>
                  <span className="block text-2xl font-bold text-gray-900 dark:text-gray-100">
                    {item.currency} {item.total.toFixed(2)}
                  </span>
                  <span className="block text-sm text-gray-600 dark:text-gray-300">
                    Estimated delivery within {item.estimatedDays}{" "}
                    {item.estimatedDays === 1 ? "day" : "days"}
                  </span>
                  {item.insurance > 0 && (
                    <span className="block text-sm text-gray-600 dark:text-gray-300">
                      Includes {item.currency} {item.insurance.toFixed(2)} insurance
                    </span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
          <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
            This price is held for 30 minutes. Import duties and taxes are not
            included.
          </p>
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
