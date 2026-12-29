"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type ApiKey = {
  id: string;
  name: string;
  prefix: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
};

export default function DeveloperPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [createdKey, setCreatedKey] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    const response = await fetch("/api/developer/keys");
    const data = await response.json();
    setKeys(data.keys || []);
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    setError("");
    setCreatedKey("");
    const response = await fetch("/api/developer/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Failed to create API key");
      return;
    }
    setCreatedKey(data.key);
    setName("");
    load();
  };

  const revoke = async (key: ApiKey) => {
    setError("");
    const response = await fetch("/api/developer/keys", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: key.id }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Failed to revoke API key");
      return;
    }
    setKeys((current) =>
      current.map((item) =>
        item.id === key.id
          ? { ...item, revokedAt: new Date().toISOString() }
          : item
      )
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <Link href="/dashboard" className="text-primary-600 dark:text-primary-300">
          Back to dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Developer API</h1>
        <p className="text-gray-600 dark:text-gray-300">
          Create API keys for the versioned shipment and tracking endpoints.
        </p>
        <div className="glass-effect p-6 rounded-2xl flex gap-3">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Key name"
            className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
          />
          <button
            type="button"
            onClick={create}
            className="px-5 py-3 bg-primary-600 text-white rounded-lg font-semibold"
          >
            Create key
          </button>
        </div>
        {createdKey && (
          <div className="p-4 bg-yellow-50 dark:bg-yellow-900/40 border border-yellow-300 dark:border-yellow-800 rounded-lg">
            <p className="font-semibold">Copy this key now:</p>
            <code className="break-all">{createdKey}</code>
          </div>
        )}
        {error && <p className="p-4 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg">{error}</p>}
        {keys.map((key) => (
          <div key={key.id} className="glass-effect p-5 rounded-2xl">
            <p className="font-bold">{key.name}</p>
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {key.prefix}... · {key.revokedAt ? "Revoked" : "Active"}
              </p>
              {!key.revokedAt && (
                <button
                  type="button"
                  onClick={() => revoke(key)}
                  className="px-3 py-2 rounded-lg bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 font-semibold"
                >
                  Revoke key
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
