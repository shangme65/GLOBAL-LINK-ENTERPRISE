"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type User = {
  id: string;
  name: string | null;
  email: string;
  role: string;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/users")
      .then((response) => response.json())
      .then((data) => setUsers(data.users || []))
      .catch(() => setError("Failed to load users"));
  }, []);

  const updateRole = async (user: User, role: string) => {
    const response = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, role }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Failed to update role");
      return;
    }
    setUsers((current) =>
      current.map((item) => (item.id === user.id ? { ...item, role } : item))
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Manage Users</h1>
        {error && <p className="p-4 bg-red-50 text-red-700 rounded-lg">{error}</p>}
        {users.map((user) => (
          <div key={user.id} className="glass-effect p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="font-bold">{user.name || user.email}</p>
              <p className="text-sm text-gray-600">{user.email}</p>
            </div>
            <select
              value={user.role}
              onChange={(event) => updateRole(user, event.target.value)}
              className="px-4 py-3 border border-gray-300 rounded-lg"
            >
              <option value="USER">User</option>
              <option value="OPERATIONS">Operations</option>
              <option value="SUPPORT">Support</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
        ))}
      </div>
    </main>
  );
}
