import { NextResponse } from "next/server";
import { z } from "zod";
import Stripe from "stripe";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { getCarrierProvider, LiveCarrierProvider } from "@/lib/carriers";
import { getPaymentStatus, getStripe } from "@/lib/payments";
import { isShipmentStatus } from "@/lib/shipments";
import { prisma } from "@/lib/prisma";
import { STAFF_ROLES } from "@/lib/roles";

const applySchema = z.object({
  apply: z.boolean().default(false),
});

export async function GET() {
  const authorization = await requireStaffRole(STAFF_ROLES);
  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  const [payments, shipments] = await Promise.all([
    prisma.payment.findMany({
      where: { checkoutSessionId: { not: null } },
      select: {
        id: true,
        shipmentId: true,
        checkoutSessionId: true,
        providerPaymentId: true,
        status: true,
        amount: true,
      },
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

  const paymentDifferences: Array<Record<string, unknown>> = [];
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
        paymentDifferences.push({
          paymentId: payment.id,
          shipmentId: payment.shipmentId,
          localStatus: payment.status,
          providerStatus,
          localProviderPaymentId: payment.providerPaymentId,
          providerPaymentId,
        });
      }
    } catch (error) {
      paymentDifferences.push({
        paymentId: payment.id,
        shipmentId: payment.shipmentId,
        error: error instanceof Error ? error.message : "Stripe lookup failed",
      });
    }
  }

  const carrierDifferences: Array<Record<string, unknown>> = [];
  for (const shipment of shipments) {
    try {
      const provider = getCarrierProvider(shipment.carrier);
      if (!(provider instanceof LiveCarrierProvider) || !provider.reconcileStatus) {
        continue;
      }
      const providerStatus = await provider.reconcileStatus(
        shipment.trackingNumber
      );
      if (isShipmentStatus(providerStatus.status) &&
          providerStatus.status !== shipment.status) {
        carrierDifferences.push({
          shipmentId: shipment.id,
          trackingNumber: shipment.trackingNumber,
          carrier: shipment.carrier,
          localStatus: shipment.status,
          providerStatus: providerStatus.status,
          location: providerStatus.location,
          description: providerStatus.description,
        });
      }
    } catch (error) {
      carrierDifferences.push({
        shipmentId: shipment.id,
        trackingNumber: shipment.trackingNumber,
        carrier: shipment.carrier,
        error: error instanceof Error ? error.message : "Carrier lookup failed",
      });
    }
  }

  return NextResponse.json({
    payments: paymentDifferences,
    shipments: carrierDifferences,
  });
}

export async function POST(request: Request) {
  const authorization = await requireStaffRole(STAFF_ROLES);
  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const body = applySchema.parse(await request.json());
    if (!body.apply) {
      return NextResponse.json({ applied: false });
    }

    let paymentUpdates = 0;
    let shipmentUpdates = 0;

    const payments = await prisma.payment.findMany({
      where: { checkoutSessionId: { not: null } },
      take: 100,
    });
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
          await prisma.payment.update({
            where: { id: payment.id },
            data: { status: providerStatus, providerPaymentId },
          });
          await recordAudit({
            actorId: authorization.session!.user.id,
            action: "payment.reconciled",
            entityType: "payment",
            entityId: payment.id,
            changes: {
              before: { status: payment.status, providerPaymentId: payment.providerPaymentId },
              after: { status: providerStatus, providerPaymentId },
            },
          });
          paymentUpdates++;
        }
      } catch {
        // Provider lookup failures are reported by GET and intentionally not applied.
      }
    }

    const shipments = await prisma.shipment.findMany({ take: 100 });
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
          await prisma.$transaction([
            prisma.shipment.update({
              where: { id: shipment.id },
              data: {
                status: providerStatus.status,
                actualDelivery:
                  providerStatus.status === "delivered" ? new Date() : shipment.actualDelivery,
              },
            }),
            prisma.trackingHistory.create({
              data: {
                shipmentId: shipment.id,
                status: providerStatus.status,
                location: providerStatus.location || shipment.origin,
                description:
                  providerStatus.description || "Status reconciled from carrier",
              },
            }),
          ]);
          shipmentUpdates++;
        }
      } catch {
        // Provider lookup failures are reported by GET and intentionally not applied.
      }
    }

    return NextResponse.json({
      applied: true,
      paymentUpdates,
      shipmentUpdates,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid reconciliation request", issues: error.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to apply reconciliation" },
      { status: 500 }
    );
  }
}
