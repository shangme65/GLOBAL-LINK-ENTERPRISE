"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";

type Ticket = {
  id: string;
  subject: string;
  status: string;
  providerTicketId: string | null;
  createdAt: string;
};

export default function SupportPage() {
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadTickets = async () => {
    const response = await fetch("/api/support/tickets");
    const data = await response.json();
    if (response.ok) setTickets(data.tickets || []);
  };

  useEffect(() => {
    loadTickets().catch(() => undefined);
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const response = await fetch("/api/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, description }),
    });
    const data = await response.json();

    if (!response.ok) {
      setError(data.error || "Unable to create support ticket");
      return;
    }

    setSubject("");
    setDescription("");
    setMessage("Support ticket submitted");
    await loadTickets();
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 px-4 py-12">
      <section className="mx-auto max-w-3xl space-y-6 rounded-2xl bg-white dark:bg-gray-900 p-6 text-gray-700 dark:text-gray-200 shadow-lg sm:p-10">
        <Link href="/" className="text-primary-600 dark:text-primary-300 font-semibold">Back to Global Link</Link>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Customer Support</h1>
        <p>Sign in to submit a support ticket. Do not send passwords or payment-card details.</p>

        <form onSubmit={submit} className="space-y-4">
          <input
            required
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            placeholder="Subject"
            className="w-full rounded-lg border px-4 py-3"
          />
          <textarea
            required
            minLength={10}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe the issue"
            rows={5}
            className="w-full rounded-lg border px-4 py-3"
          />
          <button className="rounded-lg bg-primary-600 px-5 py-3 font-semibold text-white">
            Submit ticket
          </button>
        </form>

        {message && <p className="rounded-lg bg-green-50 dark:bg-green-900/40 p-4 text-green-700 dark:text-green-300">{message}</p>}
        {error && <p className="rounded-lg bg-red-50 dark:bg-red-900/40 p-4 text-red-700 dark:text-red-300">{error}</p>}

        {tickets.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">My tickets</h2>
            {tickets.map((ticket) => (
              <div key={ticket.id} className="rounded-lg border p-4">
                <p className="font-semibold text-gray-900 dark:text-gray-100">{ticket.subject}</p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  {ticket.status}
                  {ticket.providerTicketId ? ` · ${ticket.providerTicketId}` : ""}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
