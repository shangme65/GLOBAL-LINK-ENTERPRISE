import { NextResponse } from "next/server";
import { applyPaymentUpdate } from "@/lib/payment-updates";
import { parseProviderPayment, verifyPaymentSignature } from "@/lib/payments";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "Webhook configuration missing" },
      { status: 500 }
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (
    !verifyPaymentSignature(
      payload,
      request.headers.get("x-nowpayments-sig"),
      secret
    )
  ) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const provider = parseProviderPayment(payload);
    const payment = provider.order_id
      ? await prisma.payment.findUnique({
          where: { shipmentId: provider.order_id },
        })
      : null;
    if (!payment) {
      console.error(
        `Payment ${provider.payment_id} does not match a shipment: ${provider.order_id}`
      );
      return NextResponse.json({ received: true, ignored: true });
    }

    await applyPaymentUpdate(payment, provider);
    return NextResponse.json({ received: true });
  } catch (error) {
    // A 5xx response asks the provider to send this update again.
    console.error("Failed to process payment webhook:", error);
    return NextResponse.json(
      { error: "Failed to process payment update" },
      { status: 500 }
    );
  }
}
