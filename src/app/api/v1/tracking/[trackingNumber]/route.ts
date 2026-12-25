import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: { trackingNumber: string };
};

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  const apiKey = await authenticateApiKey(request);

  if (!apiKey) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  const shipment = await prisma.shipment.findFirst({
    where: {
      trackingNumber: context.params.trackingNumber.toUpperCase(),
      userId: apiKey.userId,
    },
    include: {
      trackingHistory: {
        orderBy: { timestamp: "desc" },
      },
    },
  });

  if (!shipment) {
    return NextResponse.json(
      { error: "Shipment not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ data: shipment });
}
