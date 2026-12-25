import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dispatchWebhook } from "@/lib/webhooks";
import {
  canTransitionShipmentStatus,
  shipmentStatusUpdateSchema,
} from "@/lib/shipments";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: { id: string };
};

async function getAuthorizedShipment(id: string) {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return { session: null, shipment: null, status: 401 as const };
  }

  const shipment = await prisma.shipment.findUnique({
    where: { id },
    include: {
      payment: true,
      trackingHistory: {
        orderBy: { timestamp: "desc" },
      },
    },
  });

  if (!shipment) {
    return { session, shipment: null, status: 404 as const };
  }

  const isAdmin = session.user.role === "ADMIN";
  if (!isAdmin && shipment.userId !== session.user.id) {
    return { session, shipment: null, status: 403 as const };
  }

  return { session, shipment, status: 200 as const };
}

export async function GET(
  _request: Request,
  context: RouteContext
) {
  try {
    const result = await getAuthorizedShipment(context.params.id);

    if (result.status !== 200) {
      return NextResponse.json(
        {
          error:
            result.status === 401
              ? "Unauthorized"
              : result.status === 403
                ? "Forbidden"
                : "Shipment not found",
        },
        { status: result.status }
      );
    }

    return NextResponse.json({ shipment: result.shipment });
  } catch (error) {
    console.error("Failed to fetch shipment:", error);
    return NextResponse.json(
      { error: "Failed to fetch shipment" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  try {
    const result = await getAuthorizedShipment(context.params.id);

    if (result.status !== 200) {
      return NextResponse.json(
        {
          error:
            result.status === 401
              ? "Unauthorized"
              : result.status === 403
                ? "Forbidden"
                : "Shipment not found",
        },
        { status: result.status }
      );
    }

    if (result.session?.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const body = shipmentStatusUpdateSchema.parse(await request.json());

    if (
      !canTransitionShipmentStatus(result.shipment.status, body.status)
    ) {
      return NextResponse.json(
        {
          error: `Cannot transition shipment from ${result.shipment.status} to ${body.status}`,
        },
        { status: 409 }
      );
    }

    const shipment = await prisma.$transaction(async (tx) => {
      const updated = await tx.shipment.update({
        where: { id: result.shipment.id },
        data: {
          status: body.status,
          estimatedDelivery: body.estimatedDelivery
            ? new Date(body.estimatedDelivery)
            : result.shipment.estimatedDelivery,
          actualDelivery:
            body.status === "delivered" ? new Date() : null,
        },
      });

      await tx.trackingHistory.create({
        data: {
          shipmentId: updated.id,
          status: body.status,
          location: body.location,
          description: body.description,
        },
      });

      await tx.notification.create({
        data: {
          userId: result.shipment.userId,
          title: "Shipment status updated",
          message: `${result.shipment.trackingNumber} is now ${body.status.replace("-", " ")}.`,
          type: body.status === "delivered" ? "success" : "info",
        },
      });

      return updated;
    });

    await dispatchWebhook(result.shipment.userId, "shipment.updated", {
      shipmentId: shipment.id,
      trackingNumber: result.shipment.trackingNumber,
      status: body.status,
    });

    return NextResponse.json({ shipment });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid shipment update",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    console.error("Failed to update shipment:", error);
    return NextResponse.json(
      { error: "Failed to update shipment" },
      { status: 500 }
    );
  }
}
