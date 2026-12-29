import { NextResponse } from "next/server";
import { requireStaffRole } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { STAFF_ROLES } from "@/lib/roles";

export async function GET() {
  const authorization = await requireStaffRole(STAFF_ROLES);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const claims = await prisma.claim.findMany({
      include: {
        shipment: { select: { trackingNumber: true } },
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ claims });
  } catch (error) {
    console.error("Failed to fetch admin claims:", error);
    return NextResponse.json(
      { error: "Failed to fetch claims" },
      { status: 500 }
    );
  }
}
