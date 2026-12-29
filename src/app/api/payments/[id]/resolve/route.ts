import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, requireStaffRole } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const resolveSchema = z.object({ action: z.enum(["accept", "reopen"]) });

// Owner decision on a crypto payment that was short or used an old price.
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
    const { action } = resolveSchema.parse(await request.json());
    const status = action === "accept" ? "paid" : "expired";
    const payment = await prisma.payment.findUnique({
      where: { id: context.params.id },
    });
    const updated = await prisma.payment.updateMany({
      where: {
        id: context.params.id,
        status: { in: ["underpaid", "review"] },
      },
      data: { status },
    });
    if (!payment || updated.count === 0) {
      return NextResponse.json(
        { error: "This payment does not need a decision" },
        { status: 409 }
      );
    }

    await recordAudit({
      actorId: authorization.session.user.id,
      action: "payment.resolved",
      entityType: "payment",
      entityId: payment.id,
      changes: { before: { status: payment.status }, after: { status } },
    });
    return NextResponse.json({ status });
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }
    console.error("Failed to resolve payment:", error);
    return NextResponse.json(
      { error: "Failed to update payment" },
      { status: 500 }
    );
  }
}
