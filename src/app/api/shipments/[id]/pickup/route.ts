import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { getCarrierProvider } from "@/lib/carriers";
import { retryCarrierOperation } from "@/lib/carriers";
import { prisma } from "@/lib/prisma";
import { isManager } from "@/lib/roles";
import {
  getApiRequestId,
  reportApiError,
} from "@/lib/api-observability";

const pickupSchema = z.object({
  pickupDate: z.string().datetime(),
  pickupWindow: z.string().trim().min(1).max(100),
  instructions: z.string().trim().max(1000).optional(),
});

type RouteContext = {
  params: { id: string };
};

export async function POST(
  request: Request,
  context: RouteContext
) {
  const requestId = getApiRequestId(request);
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = pickupSchema.parse(await request.json());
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
      !isManager(session.user.role) &&
      shipment.userId !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const existingPickup = await prisma.pickup.findFirst({
      where: {
        shipmentId: shipment.id,
        pickupDate: new Date(body.pickupDate),
        pickupWindow: body.pickupWindow,
        instructions: body.instructions ?? null,
      },
    });

    if (existingPickup) {
      return NextResponse.json({
        pickup: existingPickup,
        confirmation: `existing-${existingPickup.id}`,
        duplicate: true,
      });
    }

    const result = await retryCarrierOperation(() =>
      getCarrierProvider(shipment.carrier).schedulePickup({
        trackingNumber: shipment.trackingNumber,
        ...body,
      })
    );
    const pickup = await prisma.pickup.create({
      data: {
        shipmentId: shipment.id,
        pickupDate: new Date(body.pickupDate),
        pickupWindow: body.pickupWindow,
        instructions: body.instructions,
        status: "scheduled",
      },
    });

    return NextResponse.json({
      pickup,
      confirmation: result.confirmation,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid pickup details",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    reportApiError(
      {
        requestId,
        route: "/api/shipments/[id]/pickup",
        operation: "POST",
        shipmentId: context.params.id,
      },
      error
    );
    return NextResponse.json(
      { error: "Failed to schedule pickup", requestId },
      { status: 500 }
    );
  }
}
