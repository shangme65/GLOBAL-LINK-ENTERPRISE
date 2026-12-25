import { getServerSession } from "next-auth/next";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type StaffRole = "ADMIN" | "OPERATIONS" | "SUPPORT";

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
