import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { StaffRole } from "@/lib/roles";

export async function requireStaffRole(
  allowedRoles: readonly StaffRole[]
) {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return { session: null, status: 401 as const };
  }

  if (!allowedRoles.includes(session.user.role as StaffRole)) {
    return { session, status: 403 as const };
  }

  return { session, status: 200 as const };
}

export async function requireStaffPage(allowedRoles: readonly StaffRole[]) {
  const { status } = await requireStaffRole(allowedRoles);
  if (status === 401) redirect("/auth/login");
  if (status === 403) redirect("/");
}

export async function recordAudit(input: {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  changes: Prisma.InputJsonValue;
}) {
  await prisma.auditLog.create({
    data: input,
  });
}
