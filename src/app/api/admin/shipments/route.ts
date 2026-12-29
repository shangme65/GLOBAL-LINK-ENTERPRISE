import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import {
  canTransitionShipmentStatus,
  shipmentStatuses,
} from "@/lib/shipments";

const updateSchema = z.object({
  id: z.string().cuid(),
  status: z.enum(shipmentStatuses).optional(),
  location: z.string().trim().min(1).max(255).optional(),
  description: z.string().trim().min(1).max(1000).optional(),
  carrier: z.string().trim().min(1).max(100).optional(),
  service: z.string().trim().min(1).max(100).optional(),
  estimatedDelivery: z.string().datetime().nullable().optional(),
});

export async function GET() {
  const authorization = await requireStaffRole([
    "ADMIN",
    "OPERATIONS",
    "SUPPORT",
  ]);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const shipments = await prisma.shipment.findMany({
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ shipments });
  } catch (error) {
    console.error("Failed to fetch admin shipments:", error);
    return NextResponse.json(
      { error: "Failed to fetch shipments" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const authorization = await requireStaffRole(["ADMIN", "OPERATIONS"]);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const body = updateSchema.parse(await request.json());
    const current = await prisma.shipment.findUnique({
      where: { id: body.id },
    });

    if (!current) {
      return NextResponse.json(
        { error: "Shipment not found" },
        { status: 404 }
      );
    }

    if (
      body.status &&
      body.status !== current.status &&
      !canTransitionShipmentStatus(current.status, body.status)
    ) {
      return NextResponse.json(
        {
          error: `Cannot transition shipment from ${current.status} to ${body.status}`,
        },
        { status: 409 }
      );
    }

    if (
      body.status &&
      body.status !== current.status &&
      (!body.location || !body.description)
    ) {
      return NextResponse.json(
        { error: "Location and description are required for a status change" },
        { status: 400 }
      );
    }

    const changes = {
      ...(body.status ? { status: body.status } : {}),
      ...(body.carrier ? { carrier: body.carrier } : {}),
      ...(body.service ? { service: body.service } : {}),
      ...(body.estimatedDelivery !== undefined
        ? {
            estimatedDelivery: body.estimatedDelivery
              ? new Date(body.estimatedDelivery)
              : null,
          }
        : {}),
    };

    const shipment = await prisma.$transaction(async (tx) => {
      const updateResult = await tx.shipment.updateMany({
        where: {
          id: body.id,
          ...(body.status && body.status !== current.status
            ? { status: current.status }
            : {}),
        },
        data: {
          ...changes,
          ...(body.status === "delivered"
            ? { actualDelivery: new Date() }
            : {}),
        },
      });

      if (updateResult.count === 0) {
        throw new Error("Shipment changed during update; reload and try again");
      }

      if (body.status && body.status !== current.status) {
        await tx.trackingHistory.create({
          data: {
            shipmentId: body.id,
            status: body.status,
            location: body.location!,
            description: body.description!,
          },
        });
      }

      return tx.shipment.findUniqueOrThrow({ where: { id: body.id } });
    });

    await recordAudit({
      actorId: authorization.session!.user.id,
      action: "shipment.updated",
      entityType: "shipment",
      entityId: shipment.id,
      changes: {
        before: {
          status: current.status,
          carrier: current.carrier,
          service: current.service,
          estimatedDelivery: current.estimatedDelivery,
        },
        after: changes,
      },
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

    if (
      error instanceof Error &&
      error.message === "Shipment changed during update; reload and try again"
    ) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    console.error("Failed to update admin shipment:", error);
    return NextResponse.json(
      { error: "Failed to update shipment" },
      { status: 500 }
    );
  }
}
