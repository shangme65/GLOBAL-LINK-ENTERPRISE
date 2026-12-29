import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, requireStaffRole } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const refundSchema = z.object({
  transactionId: z.string().trim().min(6).max(200),
});

// Crypto cannot be pulled back, so the owner sends the refund from their
// wallet and records the transaction here.
export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  const authorization = await requireStaffRole(["ADMIN"]);
  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: "Admin access required" },
      { status: authorization.status }
    );
  }

  try {
    const { transactionId } = refundSchema.parse(await request.json());
    const payment = await prisma.payment.findUnique({
      where: { id: context.params.id },
    });
    if (!payment || payment.status !== "paid") {
      return NextResponse.json(
        { error: "Paid payment not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.payment.updateMany({
      where: { id: payment.id, status: "paid", refundStatus: null },
      data: { refundAmount: payment.amount, refundStatus: "succeeded" },
    });
    if (updated.count === 0) {
      return NextResponse.json(
        { error: "A refund is already recorded for this payment" },
        { status: 409 }
      );
    }

    await recordAudit({
      actorId: authorization.session.user.id,
      action: "payment.refunded",
      entityType: "payment",
      entityId: payment.id,
      changes: {
        before: { refundStatus: null },
        after: {
          refundStatus: "succeeded",
          refundAmount: payment.amount,
          transactionId,
        },
      },
    });
    return NextResponse.json({ refund: { status: "succeeded" } });
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Enter the transaction ID of the refund you sent" },
        { status: 400 }
      );
    }
    console.error("Failed to record refund:", error);
    return NextResponse.json(
      { error: "Failed to record refund" },
      { status: 500 }
    );
  }
}
