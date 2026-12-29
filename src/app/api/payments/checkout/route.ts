import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import {
  checkoutSchema,
  getStripe,
} from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { isManager } from "@/lib/roles";
import { assessFraudRisk } from "@/lib/fraud";
import { getLiveQuote } from "@/lib/live-quote";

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

    const existing = await prisma.payment.findUnique({
      where: { shipmentId: shipment.id },
    });

    if (existing?.status === "paid") {
      return NextResponse.json(
        { error: "Shipment has already been paid" },
        { status: 409 }
      );
    }

    const quote = await getLiveQuote({
      origin: shipment.origin,
      destination: shipment.destination,
      weight: shipment.weight,
      dimensions: shipment.dimensions,
      service: shipment.service,
      declaredValue: shipment.declaredValue,
      insuranceSelected: shipment.insuranceSelected,
    });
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
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const stripe = getStripe();
    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: session.user.email || undefined,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: amount,
            product_data: {
              name: `Shipping ${shipment.trackingNumber}`,
              description: `${shipment.service} shipment from ${shipment.origin} to ${shipment.destination}`,
            },
          },
        },
      ],
      metadata: {
        shipmentId: shipment.id,
        userId: shipment.userId,
      },
      success_url: `${appUrl}/dashboard/shipments/${shipment.id}?payment=success`,
      cancel_url: `${appUrl}/dashboard/shipments/${shipment.id}?payment=cancelled`,
    });

    const payment = await prisma.payment.upsert({
      where: { shipmentId: shipment.id },
      create: {
        shipmentId: shipment.id,
        userId: shipment.userId,
        checkoutSessionId: checkoutSession.id,
        amount,
        status: "pending",
      },
      update: {
        checkoutSessionId: checkoutSession.id,
        amount,
        status: "pending",
      },
    });

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        receiptUrl: `${appUrl}/api/payments/${payment.id}/receipt`,
      },
    });

    return NextResponse.json({
      checkoutUrl: checkoutSession.url,
      paymentId: checkoutSession.id,
    });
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

    console.error("Failed to create payment checkout:", error);
    return NextResponse.json(
      { error: "Failed to create payment checkout" },
      { status: 500 }
    );
  }
}
