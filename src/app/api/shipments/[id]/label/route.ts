import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getCarrierProvider } from "@/lib/carriers";
import { retryCarrierOperation } from "@/lib/carriers";
import { prisma } from "@/lib/prisma";
import { isManager } from "@/lib/roles";
import {
  getApiRequestId,
  reportApiError,
} from "@/lib/api-observability";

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

    if (shipment.labelData && shipment.labelFormat) {
      return NextResponse.json({
        label: {
          reference: shipment.carrierReference,
          labelData: shipment.labelData,
          format: shipment.labelFormat,
        },
      });
    }

    const label = await retryCarrierOperation(() =>
      getCarrierProvider(shipment.carrier).createLabel(shipment)
    );
    await prisma.shipment.update({
      where: { id: shipment.id },
      data: {
        carrierReference: label.reference,
        labelData: label.labelData,
        labelFormat: label.format,
      },
    });

    return NextResponse.json({ label });
  } catch (error) {
    reportApiError(
      {
        requestId,
        route: "/api/shipments/[id]/label",
        operation: "POST",
        shipmentId: context.params.id,
      },
      error
    );
    return NextResponse.json(
      { error: "Failed to create shipment label", requestId },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: Request,
  context: RouteContext
) {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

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

  if (!shipment.labelData || !shipment.labelFormat) {
    return NextResponse.json(
      { error: "Label not generated" },
      { status: 404 }
    );
  }

  const extension =
    shipment.labelFormat === "application/pdf" ? "pdf" : "txt";

  return new NextResponse(Buffer.from(shipment.labelData, "base64"), {
    headers: {
      "Content-Type": shipment.labelFormat,
      "Content-Disposition": `attachment; filename="${shipment.trackingNumber}-label.${extension}"`,
    },
  });
}
