"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  assignableRoles,
  canChangeRole,
  canDeleteMember,
  isStaff,
  roleLabels,
  type Role,
} from "@/lib/roles";

type Member = {
  id: string;
  name: string | null;
  email: string;
  role: Role;
  isInitialAdmin: boolean;
};

const MAX_RESULTS = 25;

export default function StaffsPage() {
  const { data: session } = useSession();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");

  useEffect(() => {
    fetch("/api/admin/users")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setMembers(data.users);
      })
      .catch(() => setError("Failed to load members"))
      .finally(() => setLoading(false));
  }, []);

  const send = async (method: "PATCH" | "DELETE", id: string, body: object) => {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch("/api/admin/users", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...body }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong");
        return false;
      }
      return true;
    } catch {
      setError("Something went wrong. Please try again.");
      return false;
    } finally {
      setBusyId("");
    }
  };

  const updateRole = async (member: Member, role: Role) => {
    if (await send("PATCH", member.id, { role })) {
      setMembers((current) =>
        current.map((item) => (item.id === member.id ? { ...item, role } : item))
      );
    }
  };

  const deleteMember = async (member: Member) => {
    if (await send("DELETE", member.id, { confirmEmail })) {
      setMembers((current) => current.filter((item) => item.id !== member.id));
      setDeletingId("");
    }
  };

  const actor = session?.user;
  const staff = members.filter((member) => isStaff(member.role));
  const query = search.trim().toLowerCase();
  const registered = members.filter(
    (member) =>
      !isStaff(member.role) &&
      `${member.name || ""} ${member.email}`.toLowerCase().includes(query)
  );

  const renderMember = (member: Member) => {
    const options = actor
      ? assignableRoles.filter((role) => canChangeRole(actor, member, role))
      : [];
    const confirming = deletingId === member.id;

    return (
      <li key={member.id} className="glass-effect p-6 rounded-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <p className="font-bold break-words">
              {member.name || member.email}
              {member.id === actor?.id && " (you)"}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-300 break-words">{member.email}</p>
          </div>
          <div className="flex items-center gap-3">
            {options.length > 0 ? (
              <select
                aria-label={`Role for ${member.email}`}
                value={member.role}
                disabled={busyId === member.id}
                onChange={(event) =>
                  updateRole(member, event.target.value as Role)
                }
                className="px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
              >
                {!options.some((role) => role === member.role) && (
                  <option value={member.role}>{roleLabels[member.role]}</option>
                )}
                {options.map((role) => (
                  <option key={role} value={role}>
                    {roleLabels[role]}
                  </option>
                ))}
              </select>
            ) : (
              <span className="px-4 py-2 bg-primary-100 dark:bg-primary-800/40 text-primary-700 dark:text-primary-300 rounded-lg font-semibold">
                {roleLabels[member.role]}
              </span>
            )}
            {actor && canDeleteMember(actor, member) && !confirming && (
              <button
                type="button"
                onClick={() => {
                  setDeletingId(member.id);
                  setConfirmEmail("");
                }}
                className="px-4 py-3 text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/40 rounded-lg font-semibold"
              >
                Delete
              </button>
            )}
          </div>
        </div>

        {confirming && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              deleteMember(member);
            }}
            className="p-4 bg-red-50 dark:bg-red-900/40 border border-red-200 dark:border-red-800 rounded-lg space-y-3"
          >
            <label className="block text-sm text-red-700 dark:text-red-300">
              This permanently deletes the account and its shipments, payments,
              claims and audit history. Type <strong>{member.email}</strong> to
              confirm.
              <input
                autoFocus
                autoComplete="off"
                value={confirmEmail}
                onChange={(event) => setConfirmEmail(event.target.value)}
                className="mt-2 w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-900 dark:text-gray-100"
              />
            </label>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={
                  busyId === member.id ||
                  confirmEmail.trim().toLowerCase() !==
                    member.email.toLowerCase()
                }
                className="px-4 py-3 bg-red-600 text-white rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Delete permanently
              </button>
              <button
                type="button"
                onClick={() => setDeletingId("")}
                className="px-4 py-3 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-lg font-semibold"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </li>
    );
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/admin/dashboard" className="text-primary-600 dark:text-primary-300">
          Back to admin dashboard
        </Link>
        <h1 className="text-3xl font-bold gradient-text">Staff</h1>
        {error && (
          <p role="alert" className="p-4 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg">
            {error}
          </p>
        )}
        {loading ? (
          <p className="text-gray-600 dark:text-gray-300">Loading members...</p>
        ) : (
          <>
            <section className="space-y-4">
              <h2 className="text-xl font-bold">Current staff</h2>
              <ul className="space-y-4">{staff.map(renderMember)}</ul>
            </section>

            <section className="space-y-4">
              <h2 className="text-xl font-bold">Registered members</h2>
              <input
                type="search"
                aria-label="Search registered members"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or email"
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-700 rounded-lg"
              />
              {registered.length === 0 && (
                <p className="text-gray-600 dark:text-gray-300">No members found.</p>
              )}
              <ul className="space-y-4">
                {registered.slice(0, MAX_RESULTS).map(renderMember)}
              </ul>
              {registered.length > MAX_RESULTS && (
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Showing {MAX_RESULTS} of {registered.length}. Search to narrow
                  the list.
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
