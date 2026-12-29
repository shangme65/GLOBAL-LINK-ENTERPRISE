"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { isManager } from "@/lib/roles";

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
  const [name, setName] = useState("");
  const [carrier, setCarrier] = useState("global-link");
  const [service, setService] = useState("standard");
  const [baseRate, setBaseRate] = useState("12");
  const [weightRate, setWeightRate] = useState("2.25");
  const [error, setError] = useState("");

  const load = async () => {
    const response = await fetch("/api/admin/pricing");
    const data = await response.json();
    setRules(data.rules || []);
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    const response = await fetch("/api/admin/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        carrier,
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
    setName("");
    load();
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600 dark:text-primary-300">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Pricing Rules</h1>
        {error && <p className="p-4 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg">{error}</p>}
        {isManager(session?.user.role) && (
        <div className="glass-effect p-6 rounded-2xl grid sm:grid-cols-2 gap-4">
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Rule name" className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg" />
          <input value={carrier} onChange={(event) => setCarrier(event.target.value)} placeholder="Carrier" className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg" />
          <input value={service} onChange={(event) => setService(event.target.value)} placeholder="Service" className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg" />
          <input type="number" value={baseRate} onChange={(event) => setBaseRate(event.target.value)} placeholder="Base rate" className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg" />
          <input type="number" value={weightRate} onChange={(event) => setWeightRate(event.target.value)} placeholder="Weight rate" className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg" />
          <button type="button" onClick={save} className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold">Save rule</button>
        </div>
        )}
        {rules.map((rule) => (
          <div key={rule.id} className="glass-effect p-5 rounded-2xl">
            <p className="font-bold">{rule.name}</p>
            <p className="text-sm text-gray-600 dark:text-gray-300">{rule.carrier} · {rule.service} · ${rule.baseRate} + ${rule.weightRate}/kg</p>
          </div>
        ))}
      </div>
    </main>
  );
}
