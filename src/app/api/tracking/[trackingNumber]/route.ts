import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: { trackingNumber: string };
};

export async function GET(
  _request: Request,
  context: RouteContext
) {
  const trackingNumber = context.params.trackingNumber.trim().toUpperCase();

  if (!trackingNumber) {
    return NextResponse.json(
      { error: "Tracking number is required" },
      { status: 400 }
    );
  }

  try {
    const shipment = await prisma.shipment.findUnique({
      where: { trackingNumber },
      select: {
        trackingNumber: true,
        origin: true,
        destination: true,
        status: true,
        estimatedDelivery: true,
        actualDelivery: true,
        trackingHistory: {
          orderBy: { timestamp: "desc" },
          select: {
            id: true,
            status: true,
            location: true,
            description: true,
            timestamp: true,
          },
        },
      },
    });

    if (!shipment) {
      return NextResponse.json(
        { error: "Shipment not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ shipment });
  } catch (error) {
    console.error("Failed to fetch public tracking:", error);
    return NextResponse.json(
      { error: "Failed to fetch tracking information" },
      { status: 500 }
    );
  }
}
