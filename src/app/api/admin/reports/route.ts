import { NextResponse } from "next/server";
import { requireStaffRole } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { STAFF_ROLES } from "@/lib/roles";

function csvCell(value: unknown) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function csvResponse(filename: string, rows: unknown[][]) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

export async function GET(request: Request) {
  const authorization = await requireStaffRole(STAFF_ROLES);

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

    const reports = {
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
      };

    const format = new URL(request.url).searchParams.get("format");
    if (format === "shipments") {
      const rows = await prisma.shipment.findMany({
        select: {
          trackingNumber: true,
          origin: true,
          destination: true,
          status: true,
          carrier: true,
          service: true,
          weight: true,
          dimensions: true,
          createdAt: true,
          estimatedDelivery: true,
          actualDelivery: true,
        },
        orderBy: { createdAt: "desc" },
      });
      return csvResponse("shipments.csv", [
        [
          "tracking_number", "origin", "destination", "status", "carrier",
          "service", "weight_kg", "dimensions", "created_at",
          "estimated_delivery", "actual_delivery",
        ],
        ...rows.map((row) => [
          row.trackingNumber,
          row.origin,
          row.destination,
          row.status,
          row.carrier,
          row.service,
          row.weight,
          row.dimensions,
          row.createdAt.toISOString(),
          row.estimatedDelivery?.toISOString(),
          row.actualDelivery?.toISOString(),
        ]),
      ]);
    }

    if (format === "financial") {
      const rows = await prisma.payment.findMany({
        select: {
          id: true,
          shipment: { select: { trackingNumber: true } },
          amount: true,
          currency: true,
          status: true,
          refundAmount: true,
          refundStatus: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      });
      return csvResponse("financial-report.csv", [
        [
          "payment_id", "tracking_number", "amount_minor_units", "currency",
          "status", "refund_amount_minor_units", "refund_status", "created_at",
        ],
        ...rows.map((row) => [
          row.id,
          row.shipment.trackingNumber,
          row.amount,
          row.currency,
          row.status,
          row.refundAmount,
          row.refundStatus,
          row.createdAt.toISOString(),
        ]),
      ]);
    }

    if (format === "csv") {
      return csvResponse("admin-report.csv", [
        ["metric", "value"],
        ["shipments", reports.shipments],
        ["paidRevenueCents", reports.paidRevenueCents],
        ["openClaims", reports.openClaims],
        ...reports.byCarrier.map((item) => [`carrier:${item.carrier}`, item.count]),
        ...reports.byStatus.map((item) => [`status:${item.status}`, item.count]),
      ]);
    }

    return NextResponse.json({ reports });
  } catch (error) {
    console.error("Failed to fetch admin reports:", error);
    return NextResponse.json(
      { error: "Failed to fetch reports" },
      { status: 500 }
    );
  }
}
