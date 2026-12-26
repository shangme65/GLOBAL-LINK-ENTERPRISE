import { NextRequest, NextResponse } from "next/server";
import { getCarrierProvider, LiveCarrierProvider } from "@/lib/carriers";
import { getPaymentStatus, getStripe } from "@/lib/payments";
import { isShipmentStatus } from "@/lib/shipments";
import { prisma } from "@/lib/prisma";
import { sendReconciliationAlert } from "@/lib/alerts";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured" },
      { status: 500 }
    );
  }
  const authorization = request.headers.get("authorization");
  if (authorization !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let paymentDifferences = 0;
  let shipmentDifferences = 0;
  let errors = 0;

  const [payments, shipments] = await Promise.all([
    prisma.payment.findMany({
      where: { checkoutSessionId: { not: null } },
      take: 100,
    }),
    prisma.shipment.findMany({
      select: {
        id: true,
        trackingNumber: true,
        carrier: true,
        status: true,
      },
      take: 100,
    }),
  ]);

  for (const payment of payments) {
    if (!payment.checkoutSessionId) continue;
    try {
      const session = await getStripe().checkout.sessions.retrieve(
        payment.checkoutSessionId
      );
      const providerStatus = getPaymentStatus(session.status);
      const providerPaymentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || null;

      if (
        payment.status !== providerStatus ||
        payment.providerPaymentId !== providerPaymentId
      ) {
        paymentDifferences++;
      }
    } catch {
      errors++;
    }
  }

  for (const shipment of shipments) {
    try {
      const provider = getCarrierProvider(shipment.carrier);
      if (!(provider instanceof LiveCarrierProvider) || !provider.reconcileStatus) {
        continue;
      }
      const providerStatus = await provider.reconcileStatus(
        shipment.trackingNumber
      );
      if (
        isShipmentStatus(providerStatus.status) &&
        providerStatus.status !== shipment.status
      ) {
        shipmentDifferences++;
      }
    } catch {
      errors++;
    }
  }

  try {
    await sendReconciliationAlert({
      paymentDifferences,
      shipmentDifferences,
      errors,
    });
  } catch (error) {
    console.error("Failed to send reconciliation alert:", error);
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    new URL(request.url).origin
  ).replace(/\/$/, "");
  try {
    await fetch(`${appUrl}/api/cron/tracking-notifications`, {
      headers: { Authorization: `Bearer ${cronSecret}` },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Failed to run tracking/notification cron:", error);
  }

  return NextResponse.json({
    paymentDifferences,
    shipmentDifferences,
    errors,
  });
}
