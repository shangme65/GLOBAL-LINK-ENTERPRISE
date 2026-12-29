import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isManager } from "@/lib/roles";

type RouteContext = {
  params: { id: string };
};

export async function GET(
  _request: Request,
  context: RouteContext
) {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payment = await prisma.payment.findUnique({
    where: { id: context.params.id },
    include: {
      shipment: {
        select: {
          trackingNumber: true,
          origin: true,
          destination: true,
        },
      },
    },
  });

  if (!payment) {
    return NextResponse.json(
      { error: "Payment not found" },
      { status: 404 }
    );
  }

  if (
    !isManager(session.user.role) &&
    payment.userId !== session.user.id
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (payment.status !== "paid") {
    return NextResponse.json(
      { error: "Payment is not complete" },
      { status: 409 }
    );
  }

  const receipt = [
    "GLOBAL LINK PAYMENT RECEIPT",
    `Payment: ${payment.id}`,
    `Shipment: ${payment.shipment.trackingNumber}`,
    `From: ${payment.shipment.origin}`,
    `To: ${payment.shipment.destination}`,
    `Amount: ${(payment.amount / 100).toFixed(2)} ${payment.currency.toUpperCase()}`,
    `Status: ${payment.status}`,
    `Date: ${payment.createdAt.toISOString()}`,
  ].join("\n");

  return new NextResponse(receipt, {
    headers: {
      "Content-Type": "text/plain",
      "Content-Disposition": `attachment; filename="receipt-${payment.id}.txt"`,
    },
  });
}
