import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const apiKey = await authenticateApiKey(request);

  if (!apiKey) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const limitParam = Number(searchParams.get("limit") || "50");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(Math.trunc(limitParam), 1), 100)
    : 50;
  const cursor = searchParams.get("cursor");

  const shipments = await prisma.shipment.findMany({
    where: { userId: apiKey.userId },
    take: limit + 1,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    select: {
      id: true,
      trackingNumber: true,
      origin: true,
      destination: true,
      status: true,
      carrier: true,
      service: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const hasNextPage = shipments.length > limit;
  const page = hasNextPage ? shipments.slice(0, limit) : shipments;
  const nextCursor = hasNextPage ? page[page.length - 1]?.id : null;

  return NextResponse.json({
    data: page,
    meta: {
      count: page.length,
      limit,
      nextCursor,
    },
  });
}
