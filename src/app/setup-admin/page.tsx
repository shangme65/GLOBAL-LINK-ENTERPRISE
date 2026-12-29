import type { Metadata } from "next";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isOwner } from "@/lib/roles";
import AdminSetupClient from "./AdminSetupClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Admin Setup",
  robots: { index: false },
};

const primaryLink =
  "block bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded-lg font-semibold";
const secondaryLink =
  "block bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 px-6 py-2 rounded-lg font-semibold";

function Notice({
  title,
  tone,
  message,
  children,
}: {
  title: string;
  tone: string;
  message: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-gradient-to-br from-purple-50 via-purple-100 to-pink-50 dark:from-slate-900 dark:via-purple-900 dark:to-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-2xl p-8 text-center">
        <h1 className={`text-2xl font-bold mb-4 ${tone}`}>{title}</h1>
        <p className="text-gray-600 dark:text-gray-300 mb-6">{message}</p>
        <div className="space-y-3">{children}</div>
      </div>
    </main>
  );
}

const red = "text-red-600 dark:text-red-400";

export default async function AdminSetupPage() {
  let adminExists: boolean;
  let session: Session | null;
  try {
    const [admin, currentSession] = await Promise.all([
      prisma.user.findFirst({
        where: { role: "ADMIN" },
        select: { id: true },
      }),
      getServerSession(authOptions),
    ]);
    adminExists = Boolean(admin);
    session = currentSession;
  } catch (error) {
    console.error("Admin setup status check failed:", error);
    return (
      <Notice
        title="Database Connection Issue"
        tone="text-amber-600 dark:text-amber-400"
        message="Unable to connect to the database. This may be a temporary issue."
      >
        <a href="/setup-admin" className={primaryLink}>
          Try Again
        </a>
      </Notice>
    );
  }

  // Once an admin exists, only the admin can use this page.
  if (adminExists && !session) {
    return (
      <Notice
        title="Access Denied"
        tone={red}
        message="Admin already exists. You must be logged in as an admin to access this page."
      >
        <a
          href="/auth/login?callbackUrl=/admin/dashboard"
          className={primaryLink}
        >
          Login as Admin
        </a>
        <a href="/" className={secondaryLink}>
          Go to Home
        </a>
      </Notice>
    );
  }

  const isAdmin = isOwner(session?.user.role);
  if (adminExists && !isAdmin) {
    return (
      <Notice
        title="Access Denied"
        tone={red}
        message="You must be an admin to access this page."
      >
        <a href="/" className={primaryLink}>
          Go to Home
        </a>
      </Notice>
    );
  }

  return <AdminSetupClient isAdmin={isAdmin} />;
}
