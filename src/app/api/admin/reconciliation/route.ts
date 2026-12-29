import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { getCarrierProvider, LiveCarrierProvider } from "@/lib/carriers";
import { reconcilePayments } from "@/lib/payment-updates";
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
    reconcilePayments(false),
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

  const paymentDifferences = payments.map(({ payment, change, error }) => ({
    paymentId: payment.id,
    shipmentId: payment.shipmentId,
    localStatus: payment.status,
    ...(error ? { error } : { providerStatus: change?.status }),
  }));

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

    // Lookup failures are reported by GET and intentionally not applied.
    for (const { payment, change } of await reconcilePayments(true)) {
      if (!change) continue;
      await recordAudit({
        actorId: authorization.session!.user.id,
        action: "payment.reconciled",
        entityType: "payment",
        entityId: payment.id,
        changes: {
          before: {
            status: payment.status,
            providerPaymentId: payment.providerPaymentId,
          },
          after: change,
        },
      });
      paymentUpdates++;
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
