import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import {
  checkoutSchema,
  createInvoice,
  PAYABLE_STATUSES,
  PAYMENT_PROVIDER,
  PaymentConfigurationError,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { isManager } from "@/lib/roles";
import { assessFraudRisk } from "@/lib/fraud";
import { getQuote, PricingUnavailableError } from "@/lib/quotes";
import { quoteSchema } from "@/lib/shipments";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = checkoutSchema.parse(await request.json());
    const shipment = await prisma.shipment.findUnique({
      where: { id: body.shipmentId },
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

    if (shipment.status === "cancelled") {
      return NextResponse.json(
        { error: "This shipment has been cancelled" },
        { status: 409 }
      );
    }

    const existing = await prisma.payment.findUnique({
      where: { shipmentId: shipment.id },
    });

    if (existing && !PAYABLE_STATUSES.includes(existing.status)) {
      return NextResponse.json(
        {
          error:
            existing.status === "paid"
              ? "Shipment has already been paid"
              : "A payment for this shipment is already being handled",
        },
        { status: 409 }
      );
    }

    const quote = await getQuote(quoteSchema.parse({
      origin: shipment.origin,
      destination: shipment.destination,
      weight: shipment.weight,
      dimensions: shipment.dimensions,
      service: shipment.service,
      declaredValue: shipment.declaredValue,
      insuranceSelected: shipment.insuranceSelected,
    }));
    const amount = Math.round(quote.total * 100);
    const user = await prisma.user.findUnique({
      where: { id: shipment.userId },
      select: { createdAt: true },
    });
    const accountAgeDays = user
      ? (Date.now() - user.createdAt.getTime()) / 86_400_000
      : 0;
    const recentPaymentsCount = await prisma.payment.count({
      where: {
        userId: shipment.userId,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    });
    const fraud = assessFraudRisk({
      amountCents: amount,
      declaredValue: shipment.declaredValue,
      origin: shipment.origin,
      destination: shipment.destination,
      accountAgeDays,
      recentPaymentsCount,
    });

    if (fraud.decision === "block") {
      return NextResponse.json(
        {
          error: "Payment requires manual review",
          reasons: fraud.reasons,
        },
        { status: 422 }
      );
    }
    const appUrl = (
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    ).replace(/\/$/, "");
    const invoice = await createInvoice({
      shipmentId: shipment.id,
      description: `Shipping ${shipment.trackingNumber}`,
      amountCents: amount,
      appUrl,
    });

    const data = {
      provider: PAYMENT_PROVIDER,
      checkoutSessionId: invoice.id,
      providerPaymentId: null,
      amount,
      status: "pending",
    };
    if (existing) {
      const updated = await prisma.payment.updateMany({
        where: { id: existing.id, status: { in: PAYABLE_STATUSES } },
        data,
      });
      if (updated.count === 0) {
        return NextResponse.json(
          { error: "A payment for this shipment is already being handled" },
          { status: 409 }
        );
      }
    } else {
      const payment = await prisma.payment.create({
        data: { ...data, shipmentId: shipment.id, userId: shipment.userId },
      });
      await prisma.payment.update({
        where: { id: payment.id },
        data: { receiptUrl: `${appUrl}/api/payments/${payment.id}/receipt` },
      });
    }

    return NextResponse.json({ checkoutUrl: invoice.invoice_url });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid payment request",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    if (error instanceof PricingUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }

    console.error("Failed to create payment checkout:", error);
    if (error instanceof PaymentConfigurationError) {
      return NextResponse.json(
        { error: "Payments are not available yet. Please contact us." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create payment checkout" },
      { status: 500 }
    );
  }
}
