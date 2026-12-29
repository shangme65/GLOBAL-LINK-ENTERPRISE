"use client";

import { useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import {
  FaArrowRight,
  FaBolt,
  FaCheckCircle,
  FaEnvelope,
  FaKey,
  FaServer,
  FaShieldAlt,
  FaSyncAlt,
  FaTerminal,
  FaTimesCircle,
  FaTrashAlt,
  FaUser,
} from "react-icons/fa";

const settings = [
  { name: "ORIGIN_ADMIN_EMAIL", Icon: FaEnvelope },
  { name: "ORIGIN_ADMIN_PASSWORD", Icon: FaKey },
  { name: "ORIGIN_ADMIN_NAME", Icon: FaUser },
];

const LOGIN_PATH = "/auth/login?callbackUrl=/admin/dashboard";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function AdminSetupClient({ isAdmin }: { isAdmin: boolean }) {
  const [busy, setBusy] = useState<"initialize" | "remove" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (confirming) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [confirming]);

  const send = async (
    action: "initialize" | "remove",
    onSuccess: (data: { message: string; loginRequired?: boolean }) => Promise<void>
  ) => {
    setBusy(action);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/admin/init", {
        method: action === "initialize" ? "POST" : "DELETE",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await onSuccess(data);
    } catch (sendError) {
      setError(
        (sendError instanceof Error && sendError.message) ||
          "Something went wrong. Please try again."
      );
      setBusy(null);
    }
  };

  const initialize = () =>
    send("initialize", async (data) => {
      setMessage(
        `${data.message} ${data.loginRequired ? "Taking you to the login page..." : "Redirecting to the dashboard..."}`
      );
      if (data.loginRequired && isAdmin) await signOut({ redirect: false });
      await wait(1500);
      window.location.href = data.loginRequired
        ? LOGIN_PATH
        : "/admin/dashboard";
    });

  const remove = () => {
    setConfirming(false);
    return send("remove", async (data) => {
      setMessage(data.message);
      await signOut({ redirect: false });
      await wait(1500);
      window.location.href = "/setup-admin";
    });
  };

  return (
    <main className="min-h-screen relative overflow-hidden bg-slate-50 dark:bg-gradient-to-br dark:from-slate-950 dark:via-purple-950 dark:to-slate-950">
      <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full blur-3xl bg-gray-300 opacity-30 dark:bg-purple-500 dark:opacity-20" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 rounded-full blur-3xl bg-gray-400 opacity-20 dark:bg-blue-500" />
      </div>

      <div className="relative flex items-center justify-center min-h-screen p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-4xl">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl shadow-2xl mb-3">
              <FaShieldAlt className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold mb-2 tracking-tight text-gray-900 dark:text-white">
              Admin{" "}
              <span className="text-purple-600 dark:text-purple-400">Setup</span>
            </h1>
            <p className="text-base text-gray-600 dark:text-gray-300">
              Initialize and manage your super admin account
            </p>
            <div className="flex justify-center mt-3">
              {isAdmin ? (
                <span className="inline-flex items-center gap-1.5 bg-green-100 dark:bg-green-500/20 border border-green-300 dark:border-green-500/30 text-green-800 dark:text-green-300 px-3 py-1.5 rounded-full text-xs font-medium">
                  <FaCheckCircle className="w-3.5 h-3.5" />
                  Authenticated as Admin
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 bg-blue-100 dark:bg-blue-500/20 border border-blue-300 dark:border-blue-500/30 text-blue-800 dark:text-blue-300 px-3 py-1.5 rounded-full text-xs font-medium">
                  <FaServer className="w-3.5 h-3.5" />
                  First-Time Setup
                </span>
              )}
            </div>
          </div>

          <section className="mb-4 rounded-xl p-5 shadow-2xl bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg flex items-center justify-center">
                <FaShieldAlt className="w-4 h-4 text-white" />
              </div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Initialize Origin Admin
              </h2>
            </div>
            <p className="text-sm mb-3 leading-relaxed text-gray-600 dark:text-gray-300">
              Create or update the super admin account using credentials from
              your environment configuration.
            </p>

            <div className="rounded-xl p-4 mb-4 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10">
              <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-purple-700 dark:text-purple-300">
                <FaTerminal className="w-4 h-4" />
                Required Environment Variables
              </div>
              <ul className="space-y-2">
                {settings.map(({ name, Icon }) => (
                  <li key={name} className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    <code className="font-mono text-xs text-gray-700 dark:text-gray-300">
                      {name}
                    </code>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={initialize}
                disabled={busy !== null}
                className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed text-white px-6 py-4 rounded-xl font-semibold transition-colors shadow-lg flex items-center justify-center gap-2"
              >
                {busy === "initialize" ? (
                  <>
                    <FaSyncAlt className="w-5 h-5 animate-spin" />
                    Initializing...
                  </>
                ) : (
                  <>
                    <FaBolt className="w-5 h-5" />
                    Initialize Admin
                    <FaArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  disabled={busy !== null}
                  className="w-full bg-gradient-to-r from-red-600 to-orange-700 hover:from-red-700 hover:to-orange-800 disabled:opacity-60 disabled:cursor-not-allowed text-white px-5 py-3 rounded-xl font-semibold transition-colors shadow-lg flex items-center justify-center gap-2 text-sm"
                >
                  {busy === "remove" ? (
                    <>
                      <FaSyncAlt className="w-4 h-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <FaTrashAlt className="w-4 h-4" />
                      Remove Origin Admin
                    </>
                  )}
                </button>
              )}
            </div>
          </section>

          <div aria-live="polite">
            {message && (
              <div className="rounded-xl p-4 shadow-xl flex items-start gap-3 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20 text-green-800 dark:text-green-200">
                <FaCheckCircle className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <h3 className="font-semibold">Operation Successful</h3>
                  <p className="text-sm">{message}</p>
                </div>
              </div>
            )}
            {error && (
              <div className="rounded-xl p-4 shadow-xl flex items-start gap-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-800 dark:text-red-200">
                <FaTimesCircle className="w-5 h-5 mt-0.5 shrink-0" />
                <div>
                  <h3 className="font-semibold">Error Occurred</h3>
                  <p className="text-sm">{error}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        onClose={() => setConfirming(false)}
        aria-labelledby="remove-title"
        className="max-w-md rounded-xl p-6 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-2xl backdrop:bg-black/60"
      >
        <h2 id="remove-title" className="text-xl font-bold mb-2">
          Remove Origin Admin
        </h2>
        <p className="mb-6 text-gray-600 dark:text-gray-300">
          This permanently deletes the origin admin account, with its shipments,
          payments and activity history. You will be logged out. Continue?
        </p>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="px-5 py-2 rounded-lg font-semibold bg-gray-200 dark:bg-gray-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={remove}
            className="px-5 py-2 rounded-lg font-semibold bg-red-600 hover:bg-red-700 text-white"
          >
            Remove Admin
          </button>
        </div>
      </dialog>
    </main>
  );
}
