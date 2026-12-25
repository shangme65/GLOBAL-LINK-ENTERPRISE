import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const apiKey = await authenticateApiKey(request);

  if (!apiKey) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  const shipments = await prisma.shipment.findMany({
    where: { userId: apiKey.userId },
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

  return NextResponse.json({
    data: shipments,
    meta: { count: shipments.length },
  });
}
