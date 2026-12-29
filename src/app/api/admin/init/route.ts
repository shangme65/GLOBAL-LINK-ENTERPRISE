import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { recordAudit, requireStaffRole } from "@/lib/admin";
import { decideSetup, getConfiguredOwner } from "@/lib/owner-setup";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// First-time setup is public, so responses never include login details.
const NOT_CONFIGURED =
  "The admin login details are not set up correctly on the server.";
const EMAIL_TAKEN =
  "The configured admin email already belongs to a registered member.";

const accountSelect = { id: true, role: true, isInitialAdmin: true } as const;

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

function tooManyRequests(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return !checkRateLimit(`admin-init:${ip}`, 5, 60_000).allowed;
}

// Creates the owner, or updates it when the current owner asks.
export async function POST(request: Request) {
  if (tooManyRequests(request)) {
    return fail("Too many attempts. Please wait a minute and try again.", 429);
  }

  try {
    const [{ session, status }, existingOwner] = await Promise.all([
      requireStaffRole(["ADMIN"]),
      prisma.user.findFirst({ where: { role: "ADMIN" }, select: { id: true } }),
    ]);
    const callerIsOwner = status === 200;
    if (existingOwner && !callerIsOwner) {
      return fail("Admin already exists. Please log in as the admin.", 403);
    }

    const configured = getConfiguredOwner(process.env);
    if (!configured) return fail(NOT_CONFIGURED, 500);

    const account = await prisma.user.findUnique({
      where: { email: configured.email },
      select: accountSelect,
    });
    const decision = decideSetup({
      ownerExists: Boolean(existingOwner),
      callerIsOwner,
      configuredAccount: account,
    });
    if (decision === "forbidden") return fail("Forbidden", 403);
    if (decision === "email-taken") return fail(EMAIL_TAKEN, 409);

    const data = {
      password: await hash(configured.password, 12),
      name: configured.name,
      role: "ADMIN" as const,
      isInitialAdmin: true,
      isEmailVerified: true,
    };
    const owner = await prisma.$transaction(async (tx) => {
      // Only one account is the origin admin.
      await tx.user.updateMany({
        where: { isInitialAdmin: true, email: { not: configured.email } },
        data: { isInitialAdmin: false },
      });
      return account
        ? tx.user.update({
            where: { id: account.id },
            data,
            select: { id: true },
          })
        : tx.user.create({
            data: { ...data, email: configured.email },
            select: { id: true },
          });
    });

    await recordAudit({
      actorId: session?.user.id ?? owner.id,
      action: account ? "owner.updated" : "owner.created",
      entityType: "user",
      entityId: owner.id,
      changes: {},
    });

    return NextResponse.json({
      message: account
        ? "Origin admin updated successfully."
        : "Origin admin created successfully.",
      // The current owner stays logged in when their own account was updated.
      loginRequired: session?.user.id !== owner.id,
    });
  } catch (error) {
    console.error("Admin setup failed:", error);
    return fail("Failed to initialize the admin. Please try again.", 500);
  }
}

// Permanently deletes the origin admin so setup can run again.
export async function DELETE(request: Request) {
  if (tooManyRequests(request)) {
    return fail("Too many attempts. Please wait a minute and try again.", 429);
  }

  const { status } = await requireStaffRole(["ADMIN"]);
  if (status !== 200) {
    return fail(status === 401 ? "Unauthorized" : "Forbidden", status);
  }

  try {
    const target = await prisma.user.findFirst({
      where: { isInitialAdmin: true, role: "ADMIN" },
      select: accountSelect,
    });
    if (!target) return fail("Origin admin not found.", 404);

    // Don't delete the owner if setup could not create a new one afterwards.
    const configured = getConfiguredOwner(process.env);
    if (!configured) return fail(NOT_CONFIGURED, 409);
    const next = await prisma.user.findUnique({
      where: { email: configured.email },
      select: accountSelect,
    });
    if (next && next.role !== "ADMIN") return fail(EMAIL_TAKEN, 409);

    await prisma.$transaction([
      // No relation to User, so this table is not covered by the cascades.
      prisma.notificationDelivery.deleteMany({ where: { userId: target.id } }),
      prisma.user.delete({ where: { id: target.id } }),
    ]);

    return NextResponse.json({ message: "Origin admin removed." });
  } catch (error) {
    console.error("Failed to remove the origin admin:", error);
    return fail("Failed to remove the origin admin.", 500);
  }
}
