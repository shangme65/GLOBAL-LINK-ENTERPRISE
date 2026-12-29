import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/roles";
import { sendAnalyticsEvent } from "@/lib/analytics-provider";
import { z } from "zod";

const eventSchema = z.object({
  name: z.string().trim().min(1).max(200),
  properties: z.record(z.unknown()).default({}),
  occurredAt: z.string().datetime().optional(),
});

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const canViewAll = isStaff(session.user.role);
  const where = canViewAll ? {} : { userId: session.user.id };
  const [shipments, delivered, inTransit, revenue, carrierStatusCounts, delayedShipments, exceptions] = await Promise.all([
    prisma.shipment.count({ where }),
    prisma.shipment.count({ where: { ...where, status: "delivered" } }),
    prisma.shipment.count({ where: { ...where, status: "in-transit" } }),
    prisma.payment.aggregate({
      where: {
        status: "paid",
        ...(canViewAll ? {} : { userId: session.user.id }),
      },
      _sum: { amount: true },
    }),
    prisma.shipment.groupBy({
      by: ["carrier", "status"],
      where,
      _count: { _all: true },
    }),
    prisma.shipment.count({
      where: {
        ...where,
        status: { in: ["pending", "in-transit"] },
        estimatedDelivery: { lt: new Date() },
      },
    }),
    prisma.shipment.count({
      where: { ...where, deliveryException: { not: null } },
    }),
  ]);

  return NextResponse.json({
    analytics: {
      shipments,
      delivered,
      inTransit,
      deliveryRate: shipments ? delivered / shipments : 0,
      paidRevenueCents: revenue._sum.amount || 0,
      delayedShipments,
      exceptions,
      byCarrier: carrierStatusCounts.map((item) => ({
        carrier: item.carrier,
        status: item.status,
        count: item._count._all,
      })),
    },
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const event = eventSchema.parse(await request.json());
    await sendAnalyticsEvent({
      ...event,
      properties: {
        ...event.properties,
        userId: session.user.id,
      },
    });
    return NextResponse.json({ accepted: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid analytics event", issues: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to send analytics event",
      },
      { status: 503 }
    );
  }
}
