import { randomBytes } from "crypto";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  isShipmentStatus,
  shipmentCreateSchema,
} from "@/lib/shipments";
import {
  getApiRequestId,
  reportApiError,
} from "@/lib/api-observability";

export const dynamic = "force-dynamic";

function getTrackingNumber() {
  const year = new Date().getUTCFullYear();
  const token = randomBytes(6).toString("hex").toUpperCase();
  return `GL-${year}-${token}`;
}

export async function GET(request: Request) {
  const requestId = getApiRequestId(request);
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const search = searchParams.get("search")?.trim();

  if (status && status !== "all" && !isShipmentStatus(status)) {
    return NextResponse.json(
      { error: "Invalid shipment status" },
      { status: 400 }
    );
  }

  const isAdmin = session.user.role === "ADMIN";

  try {
    const shipments = await prisma.shipment.findMany({
      where: {
        ...(isAdmin ? {} : { userId: session.user.id }),
        ...(status && status !== "all" ? { status } : {}),
        ...(search
          ? {
              OR: [
                { trackingNumber: { contains: search, mode: "insensitive" } },
                { origin: { contains: search, mode: "insensitive" } },
                { destination: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        trackingHistory: {
          orderBy: { timestamp: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ shipments });
  } catch (error) {
    reportApiError(
      { requestId, route: "/api/shipments", operation: "GET" },
      error
    );
    return NextResponse.json(
      { error: "Failed to fetch shipments", requestId },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const requestId = getApiRequestId(request);
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = shipmentCreateSchema.parse(await request.json());
    const shipment = await prisma.$transaction(async (tx) => {
      const created = await tx.shipment.create({
        data: {
          trackingNumber: getTrackingNumber(),
          userId: session.user.id,
          origin: body.origin,
          destination: body.destination,
          weight: body.weight,
          dimensions: body.dimensions,
          description: body.description,
          carrier: body.carrier,
          service: body.service,
          declaredValue: body.declaredValue,
          customsRequired: body.customsRequired,
          quantity: body.quantity,
          insuranceSelected: body.insuranceSelected,
          customsDocuments: body.customsDocuments,
          estimatedDelivery: body.estimatedDelivery
            ? new Date(body.estimatedDelivery)
            : null,
        },
      });

      await tx.trackingHistory.create({
        data: {
          shipmentId: created.id,
          status: "pending",
          location: body.origin,
          description: "Shipment created",
        },
      });

      return created;
    });

    return NextResponse.json({ shipment }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid shipment data",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    reportApiError(
      { requestId, route: "/api/shipments", operation: "POST" },
      error
    );
    return NextResponse.json(
      { error: "Failed to create shipment", requestId },
      { status: 500 }
    );
  }
}
