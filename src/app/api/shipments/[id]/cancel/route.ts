import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getCarrierProvider } from "@/lib/carriers";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: { id: string };
};

export async function POST(
  _request: Request,
  context: RouteContext
) {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const shipment = await prisma.shipment.findUnique({
      where: { id: context.params.id },
    });

    if (!shipment) {
      return NextResponse.json(
        { error: "Shipment not found" },
        { status: 404 }
      );
    }

    if (
      session.user.role !== "ADMIN" &&
      shipment.userId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (
      shipment.status === "delivered" ||
      shipment.status === "cancelled"
    ) {
      return NextResponse.json(
        { error: "Shipment cannot be cancelled" },
        { status: 409 }
      );
    }

    await getCarrierProvider().cancelShipment(shipment.trackingNumber);
    await prisma.$transaction([
      prisma.shipment.update({
        where: { id: shipment.id },
        data: { status: "cancelled" },
      }),
      prisma.trackingHistory.create({
        data: {
          shipmentId: shipment.id,
          status: "cancelled",
          location: shipment.origin,
          description: "Shipment cancelled",
        },
      }),
      prisma.notification.create({
        data: {
          userId: shipment.userId,
          title: "Shipment cancelled",
          message: `${shipment.trackingNumber} was cancelled.`,
          type: "warning",
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to cancel shipment:", error);
    return NextResponse.json(
      { error: "Failed to cancel shipment" },
      { status: 500 }
    );
  }
}
