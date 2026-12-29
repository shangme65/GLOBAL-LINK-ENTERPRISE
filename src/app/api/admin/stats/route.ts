import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/roles";

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (
      !session ||
      !isStaff(session.user.role)
    ) {
      return NextResponse.json(
        { error: "Unauthorized. Staff access required." },
        { status: 403 }
      );
    }

    // Fetch admin statistics
    const [
      totalUsers,
      totalShipments,
      pendingShipments,
      totalNotifications,
      openClaims,
      paidRevenueCents,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.shipment.count(),
      prisma.shipment.count({ where: { status: "pending" } }),
      prisma.notification.count(),
      prisma.claim.count({
        where: { status: { in: ["submitted", "reviewing"] } },
      }),
      prisma.payment.aggregate({
        where: { status: "paid" },
        _sum: { amount: true },
      }),
    ]);

    return NextResponse.json({
      totalUsers,
      totalShipments,
      pendingShipments,
      totalNotifications,
      openClaims,
      paidRevenueCents: paidRevenueCents._sum.amount || 0,
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    return NextResponse.json(
      { error: "Failed to fetch admin statistics" },
      { status: 500 }
    );
  }
}
