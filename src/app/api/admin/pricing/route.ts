import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { getLiveRateMode } from "@/lib/easyship";
import { prisma } from "@/lib/prisma";
import { OWN_CARRIER } from "@/lib/shipments";
import { MANAGER_ROLES, STAFF_ROLES } from "@/lib/roles";

const ruleSchema = z.object({
  name: z.string().trim().min(1).max(100),
  service: z.enum(["standard", "express"]),
  baseRate: z.number().nonnegative(),
  weightRate: z.number().nonnegative(),
  active: z.boolean().default(true),
});

export async function GET() {
  const authorization = await requireStaffRole(STAFF_ROLES);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  const rules = await prisma.pricingRule.findMany({
    orderBy: [{ carrier: "asc" }, { service: "asc" }],
  });

  return NextResponse.json({ rules, liveRates: getLiveRateMode() });
}

export async function POST(request: Request) {
  const authorization = await requireStaffRole(MANAGER_ROLES);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const body = ruleSchema.parse(await request.json());
    const key = { carrier: OWN_CARRIER, service: body.service };
    const existing = await prisma.pricingRule.findUnique({
      where: { carrier_service: key },
      select: { id: true },
    });
    const rule = await prisma.pricingRule.upsert({
      where: { carrier_service: key },
      create: { ...body, carrier: OWN_CARRIER },
      update: body,
    });

    await recordAudit({
      actorId: authorization.session!.user.id,
      action: existing ? "pricing.updated" : "pricing.created",
      entityType: "pricingRule",
      entityId: rule.id,
      changes: body,
    });

    return NextResponse.json({ rule }, { status: existing ? 200 : 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid pricing rule",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    console.error("Failed to save pricing rule:", error);
    return NextResponse.json(
      { error: "Failed to save pricing rule" },
      { status: 500 }
    );
  }
}
