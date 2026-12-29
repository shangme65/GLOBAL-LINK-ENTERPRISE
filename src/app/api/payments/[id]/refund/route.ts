import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getStripe } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/lib/admin";

type RouteContext = {
  params: { id: string };
};

export async function POST(
  _request: Request,
  context: RouteContext
) {
  const session = await getServerSession(authOptions);

  if (!session?.user.id || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { id: context.params.id },
    });

    if (!payment || payment.status !== "paid") {
      return NextResponse.json(
        { error: "Paid payment not found" },
        { status: 404 }
      );
    }

    if (
      payment.refundStatus === "succeeded" &&
      payment.refundAmount >= payment.amount
    ) {
      return NextResponse.json(
        { error: "Payment has already been fully refunded" },
        { status: 409 }
      );
    }

    if (!payment.providerPaymentId) {
      return NextResponse.json(
        { error: "Payment provider reference missing" },
        { status: 409 }
      );
    }

    const refund = await getStripe().refunds.create(
      { payment_intent: payment.providerPaymentId },
      { idempotencyKey: `full-refund-${payment.id}` }
    );

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        refundAmount: payment.amount,
        refundStatus: refund.status,
      },
    });

    await recordAudit({
      actorId: session.user.id,
      action: "payment.refunded",
      entityType: "payment",
      entityId: payment.id,
      changes: {
        before: { refundStatus: payment.refundStatus },
        after: { refundStatus: refund.status, refundAmount: payment.amount },
      },
    });

    return NextResponse.json({ refund });
  } catch (error) {
    console.error("Failed to refund payment:", error);
    return NextResponse.json(
      { error: "Failed to refund payment" },
      { status: 500 }
    );
  }
}
