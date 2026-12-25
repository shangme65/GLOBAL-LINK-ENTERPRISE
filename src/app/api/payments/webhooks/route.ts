import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getPaymentStatus, getStripe } from "@/lib/payments";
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

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const shipmentId = session.metadata?.shipmentId;

      if (!shipmentId) {
        return NextResponse.json(
          { error: "Shipment metadata missing" },
          { status: 400 }
        );
      }

      await prisma.payment.update({
        where: { shipmentId },
        data: {
          providerPaymentId: session.payment_intent as string | null,
          status: getPaymentStatus(session.status),
        },
      });

      const payment = await prisma.payment.findUnique({
        where: { shipmentId },
        select: { userId: true, amount: true, currency: true },
      });

      if (payment) {
        await dispatchWebhook(payment.userId, "payment.paid", {
          shipmentId,
          amount: payment.amount,
          currency: payment.currency,
        });
      }
    }

    if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      const shipmentId = session.metadata?.shipmentId;

      if (shipmentId) {
        await prisma.payment.update({
          where: { shipmentId },
          data: { status: "expired" },
        });
      }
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
