import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripe } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { dispatchWebhook } from "@/lib/webhooks";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!process.env.STRIPE_WEBHOOK_SECRET || !signature) {
    return NextResponse.json(
      { error: "Webhook configuration missing" },
      { status: 500 }
    );
  }

  try {
    const event = getStripe().webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );

    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      const shipmentId = session.metadata?.shipmentId;

      if (!shipmentId) {
        return NextResponse.json(
          { error: "Shipment metadata missing" },
          { status: 400 }
        );
      }

      if (session.payment_status !== "paid") {
        return NextResponse.json({ received: true, pending: true });
      }

      const payment = await prisma.payment.findUnique({
        where: { checkoutSessionId: session.id },
        select: {
          id: true,
          shipmentId: true,
          userId: true,
          amount: true,
          currency: true,
        },
      });
      if (!payment || payment.shipmentId !== shipmentId) {
        return NextResponse.json({ received: true, ignored: true });
      }

      const update = await prisma.payment.updateMany({
        where: { id: payment.id, status: { in: ["pending", "expired"] } },
        data: {
          providerPaymentId:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : session.payment_intent?.id,
          status: "paid",
        },
      });

      if (update.count > 0) {
        await dispatchWebhook(payment.userId, "payment.paid", {
          shipmentId,
          amount: payment.amount,
          currency: payment.currency,
        });
      }
    }

    if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      await prisma.payment.updateMany({
        where: { checkoutSessionId: session.id, status: "pending" },
        data: { status: "expired" },
      });
    }

    if (event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as Stripe.Checkout.Session;
      await prisma.payment.updateMany({
        where: { checkoutSessionId: session.id, status: "pending" },
        data: { status: "failed" },
      });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Failed to process payment webhook:", error);
    return NextResponse.json(
      { error: "Invalid payment webhook" },
      { status: 400 }
    );
  }
}
