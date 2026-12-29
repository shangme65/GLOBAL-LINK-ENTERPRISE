"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FaShieldAlt, FaSpinner } from "react-icons/fa";

type SetupState = "loading" | "error" | "uninitialized" | "initialized";

const buttonClass =
  "w-full px-6 py-3 bg-gradient-to-r from-primary-600 to-primary-700 text-white rounded-lg font-semibold shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2";

export default function SetupAdminPage() {
  const [state, setState] = useState<SetupState>("loading");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const checkStatus = useCallback(async () => {
    setState("loading");
    try {
      const response = await fetch("/api/admin/init", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || typeof data.initialized !== "boolean") {
        throw new Error("Status check failed");
      }
      setState(data.initialized ? "initialized" : "uninitialized");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const initialize = async () => {
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/admin/init", { method: "POST" });
      // 409 means another request finished setup first.
      if (response.ok || response.status === 409) {
        setState("initialized");
        return;
      }
      const data = await response.json();
      setError(data.error || "Admin setup could not be completed.");
    } catch {
      setError("Admin setup could not be completed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full glass-effect p-8 rounded-2xl text-center">
        <FaShieldAlt className="w-16 h-16 text-primary-600 dark:text-primary-300 mx-auto mb-4" />
        <h1 className="text-3xl font-bold gradient-text mb-6">Admin Setup</h1>

        <div aria-live="polite">
          {state === "loading" && (
            <FaSpinner
              aria-label="Checking admin status"
              className="w-8 h-8 text-primary-600 dark:text-primary-300 animate-spin mx-auto"
            />
          )}

          {state === "error" && (
            <>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                We couldn&apos;t check the admin status.
              </p>
              <button type="button" onClick={checkStatus} className={buttonClass}>
                Try again
              </button>
            </>
          )}

          {state === "uninitialized" && (
            <>
              {error && (
                <p className="p-4 mb-4 bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 rounded-lg text-sm">
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={initialize}
                disabled={submitting}
                className={buttonClass}
              >
                {submitting && <FaSpinner className="animate-spin" />}
                {submitting ? "Initializing..." : "Initialize Admin"}
              </button>
            </>
          )}

          {state === "initialized" && (
            <Link
              href="/auth/login?callbackUrl=/admin/dashboard"
              className={buttonClass}
            >
              Login as Admin
            </Link>
          )}
        </div>

        <Link
          href="/"
          className="inline-block mt-6 text-primary-600 dark:text-primary-300 hover:text-primary-700 dark:hover:text-primary-300 font-semibold text-sm"
        >
          ← Back to Home
        </Link>
      </div>
    </main>
  );
}
