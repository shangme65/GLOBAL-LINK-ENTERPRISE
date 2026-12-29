"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type AuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { name: string | null; email: string };
};

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    fetch("/api/admin/audit")
      .then((response) => response.json())
      .then((data) => setLogs(data.logs || []));
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600 dark:text-primary-300">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Audit Logs</h1>
        {logs.map((log) => (
          <div key={log.id} className="glass-effect p-5 rounded-2xl">
            <p className="font-bold">{log.action}</p>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              {log.actor.name || log.actor.email} · {log.entityType} · {log.entityId}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {new Date(log.createdAt).toLocaleString()}
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}
