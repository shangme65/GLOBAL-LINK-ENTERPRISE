import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { trackingNumberSchema } from "@/lib/shipments";
import {
  getApiRequestId,
  reportApiError,
} from "@/lib/api-observability";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: { trackingNumber: string };
};

export async function GET(
  request: Request,
  context: RouteContext
) {
  const requestId = getApiRequestId(request);
  const parsedTrackingNumber = trackingNumberSchema.safeParse(
    context.params.trackingNumber
  );

  if (!parsedTrackingNumber.success) {
    return NextResponse.json(
      {
        error: "Invalid tracking number. Check the number and try again.",
        requestId,
      },
      { status: 400 }
    );
  }

  const trackingNumber = parsedTrackingNumber.data;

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
        deliveryProof: true,
        deliveryException: true,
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
        {
          error: "No shipment was found for this tracking number.",
          requestId,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ shipment });
  } catch (error) {
    reportApiError(
      {
        requestId,
        route: "/api/tracking/[trackingNumber]",
        operation: "GET",
      },
      error
    );
    return NextResponse.json(
      { error: "Failed to fetch tracking information", requestId },
      { status: 500 }
    );
  }
}
