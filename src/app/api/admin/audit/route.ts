import { NextResponse } from "next/server";
import { requireStaffRole } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { MANAGER_ROLES } from "@/lib/roles";

export async function GET() {
  const authorization = await requireStaffRole(MANAGER_ROLES);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const logs = await prisma.auditLog.findMany({
      include: {
        actor: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("Failed to fetch audit logs:", error);
    return NextResponse.json(
      { error: "Failed to fetch audit logs" },
      { status: 500 }
    );
  }
}
