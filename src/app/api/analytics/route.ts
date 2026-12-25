import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isStaff = ["ADMIN", "OPERATIONS"].includes(session.user.role);
  const where = isStaff ? {} : { userId: session.user.id };
  const [shipments, delivered, inTransit, revenue] = await Promise.all([
    prisma.shipment.count({ where }),
    prisma.shipment.count({ where: { ...where, status: "delivered" } }),
    prisma.shipment.count({ where: { ...where, status: "in-transit" } }),
    prisma.payment.aggregate({
      where: {
        status: "paid",
        ...(isStaff ? {} : { userId: session.user.id }),
      },
      _sum: { amount: true },
    }),
  ]);

  return NextResponse.json({
    analytics: {
      shipments,
      delivered,
      inTransit,
      deliveryRate: shipments ? delivered / shipments : 0,
      paidRevenueCents: revenue._sum.amount || 0,
    },
  });
}
