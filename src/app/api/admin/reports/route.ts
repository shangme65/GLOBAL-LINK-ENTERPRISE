import { NextResponse } from "next/server";
import { requireStaffRole } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const authorization = await requireStaffRole(["ADMIN", "OPERATIONS"]);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const [
      shipments,
      paidPayments,
      openClaims,
      carrierCounts,
      statusCounts,
    ] = await Promise.all([
      prisma.shipment.count(),
      prisma.payment.aggregate({
        where: { status: "paid" },
        _sum: { amount: true },
      }),
      prisma.claim.count({
        where: {
          status: {
            in: ["submitted", "reviewing"],
          },
        },
      }),
      prisma.shipment.groupBy({
        by: ["carrier"],
        _count: { carrier: true },
      }),
      prisma.shipment.groupBy({
        by: ["status"],
        _count: { status: true },
      }),
    ]);

    return NextResponse.json({
      reports: {
        shipments,
        paidRevenueCents: paidPayments._sum.amount || 0,
        openClaims,
        byCarrier: carrierCounts.map((item) => ({
          carrier: item.carrier,
          count: item._count.carrier,
        })),
        byStatus: statusCounts.map((item) => ({
          status: item.status,
          count: item._count.status,
        })),
      },
    });
  } catch (error) {
    console.error("Failed to fetch admin reports:", error);
    return NextResponse.json(
      { error: "Failed to fetch reports" },
      { status: 500 }
    );
  }
}
