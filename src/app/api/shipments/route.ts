import { randomBytes } from "crypto";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isManager } from "@/lib/roles";
import { verifyQuote } from "@/lib/quotes";
import { ITEM_CATEGORIES } from "@/lib/item-categories";
import {
  formatAddress,
  isShipmentStatus,
  OWN_CARRIER,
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

async function findShipmentByCreationKey(userId: string, creationKey: string) {
  const matches = await prisma.$queryRaw<Array<{ id: string }>>`
    SELECT "id" FROM "Shipment"
    WHERE "userId" = ${userId} AND "creationKey" = ${creationKey}
    LIMIT 1
  `;
  if (!matches[0]) return null;
  return prisma.shipment.findUnique({ where: { id: matches[0].id } });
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
  const requestedLimit = Number(searchParams.get("limit") || "25");
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(Math.trunc(requestedLimit), 1), 100)
    : 25;
  const cursor = searchParams.get("cursor")?.trim();

  if (cursor && !z.string().cuid().safeParse(cursor).success) {
    return NextResponse.json(
      { error: "Invalid shipment cursor" },
      { status: 400 }
    );
  }

  if (status && status !== "all" && !isShipmentStatus(status)) {
    return NextResponse.json(
      { error: "Invalid shipment status" },
      { status: 400 }
    );
  }

  const isAdmin = isManager(session.user.role);

  try {
    const results = await prisma.shipment.findMany({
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
      take: limit + 1,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    const hasNextPage = results.length > limit;
    const shipments = hasNextPage ? results.slice(0, limit) : results;

    return NextResponse.json({
      shipments,
      meta: {
        count: shipments.length,
        limit,
        nextCursor: hasNextPage ? shipments[shipments.length - 1]?.id : null,
      },
    });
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

  const parsedCreationKey = z.string().uuid().safeParse(
    request.headers.get("idempotency-key")
  );
  if (!parsedCreationKey.success) {
    return NextResponse.json(
      { error: "A valid Idempotency-Key header is required" },
      { status: 400 }
    );
  }
  const creationKey = parsedCreationKey.data;

  try {
    const body = shipmentCreateSchema.parse(await request.json());
    const existing = await findShipmentByCreationKey(session.user.id, creationKey);
    if (existing) {
      return NextResponse.json({ shipment: existing }, { status: 200 });
    }

    const quote = verifyQuote(
      body.quoteToken,
      body.service,
      body,
      session.user.id
    );
    if (!quote) {
      return NextResponse.json(
        { error: "This price has expired. Please calculate the quote again." },
        { status: 409 }
      );
    }
    const origin = formatAddress(body.sender);

    const shipment = await prisma.$transaction(async (tx) => {
      const created = await tx.shipment.create({
        data: {
          trackingNumber: getTrackingNumber(),
          userId: session.user.id,
          origin,
          destination: formatAddress(body.recipient),
          weight: body.weight,
          dimensions: `${body.length} x ${body.width} x ${body.height} cm`,
          description: [ITEM_CATEGORIES[body.category], body.description]
            .filter(Boolean)
            .join(": "),
          carrier: OWN_CARRIER,
          service: body.service,
          declaredValue: body.declaredValue,
          customsRequired: body.customsRequired,
          quantity: body.quantity,
          insuranceSelected: body.insuranceSelected,
          customsDocuments: body.customsDocuments,
          quotedAmount: quote.totalCents,
          estimatedDelivery: new Date(
            Date.now() + quote.estimatedDays * 86_400_000
          ),
        },
      });

      await tx.$executeRaw`
        UPDATE "Shipment" SET "creationKey" = ${creationKey}
        WHERE "id" = ${created.id}
      `;

      await tx.trackingHistory.create({
        data: {
          shipmentId: created.id,
          status: "pending",
          location: origin,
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

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const existing = await findShipmentByCreationKey(session.user.id, creationKey);
      if (existing) {
        return NextResponse.json({ shipment: existing }, { status: 200 });
      }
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
