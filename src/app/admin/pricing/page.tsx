"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { isManager } from "@/lib/roles";
import { MARGIN_PERCENT } from "@/lib/pricing";

type Rule = {
  id: string;
  name: string;
  carrier: string;
  service: string;
  baseRate: number;
  weightRate: number;
  active: boolean;
};

export default function AdminPricingPage() {
  const { data: session } = useSession();
  const [rules, setRules] = useState<Rule[]>([]);
  const [liveRates, setLiveRates] = useState<"off" | "test" | "live" | null>(null);
  const [name, setName] = useState("Standard delivery");
  const [service, setService] = useState("standard");
  const [baseRate, setBaseRate] = useState("");
  const [weightRate, setWeightRate] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    const response = await fetch("/api/admin/pricing");
    const data = await response.json();
    setRules(data.rules || []);
    setLiveRates(data.liveRates ?? null);
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    setError("");
    if (!name.trim() || !(Number(baseRate) > 0) || weightRate === "") {
      setError("Enter a name, a base price above 0 and a price per kg");
      return;
    }
    const response = await fetch("/api/admin/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        service,
        baseRate: Number(baseRate),
        weightRate: Number(weightRate),
        active: true,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Failed to save pricing rule");
      return;
    }
    load();
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600 dark:text-primary-300">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Pricing</h1>
        {liveRates && (
          <div className="glass-effect p-6 rounded-2xl space-y-2">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
              Live carrier prices:{" "}
              {{ off: "not connected", test: "test mode", live: "connected" }[liveRates]}
            </h2>
            <p className="text-gray-600 dark:text-gray-300">
              {liveRates === "off"
                ? `Add your Easyship token (EASYSHIP_API_TOKEN) to charge real carrier prices plus ${MARGIN_PERCENT}%. Until then, customers pay the prices set below.`
                : `Customers pay the carrier's price plus ${MARGIN_PERCENT}%. Standard uses the cheapest carrier and Express the fastest.`}
            </p>
            {liveRates === "test" && (
              <p className="p-4 bg-amber-50 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 rounded-lg">
                These are sample prices, not real ones. Switch to a live Easyship
                token before taking real orders.
              </p>
            )}
          </div>
        )}
        {error && <p className="p-4 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg">{error}</p>}
        {liveRates === "off" && isManager(session?.user.role) && (
        <div className="glass-effect p-6 rounded-2xl grid sm:grid-cols-2 gap-4">
          <p className="sm:col-span-2 text-sm text-gray-600 dark:text-gray-300">
            Customers pay the base price plus the price per kg. Saving a service
            again replaces its price.
          </p>
          <label>
            Service
            <select
              value={service}
              onChange={(event) => {
                setService(event.target.value);
                setName(event.target.value === "express" ? "Express delivery" : "Standard delivery");
              }}
              className="w-full mt-1 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
            >
              <option value="standard">Standard</option>
              <option value="express">Express</option>
            </select>
          </label>
          <label>
            Name
            <input value={name} onChange={(event) => setName(event.target.value)} className="w-full mt-1 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg" />
          </label>
          <label>
            Base price (USD)
            <input type="number" min="0" step="0.01" value={baseRate} onChange={(event) => setBaseRate(event.target.value)} className="w-full mt-1 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg" />
          </label>
          <label>
            Price per kg (USD)
            <input type="number" min="0" step="0.01" value={weightRate} onChange={(event) => setWeightRate(event.target.value)} className="w-full mt-1 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg" />
          </label>
          <button type="button" onClick={save} className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold">Save rule</button>
        </div>
        )}
        {liveRates === "off" && rules.map((rule) => (
          <div key={rule.id} className="glass-effect p-5 rounded-2xl">
            <p className="font-bold">{rule.name}</p>
            <p className="text-sm text-gray-600 dark:text-gray-300">{rule.service} · ${rule.baseRate} + ${rule.weightRate}/kg</p>
          </div>
        ))}
      </div>
    </main>
  );
}
