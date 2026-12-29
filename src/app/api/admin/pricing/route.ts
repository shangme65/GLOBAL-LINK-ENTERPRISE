import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { MANAGER_ROLES, STAFF_ROLES } from "@/lib/roles";

const ruleSchema = z.object({
  id: z.string().cuid().optional(),
  name: z.string().trim().min(1).max(100),
  carrier: z.string().trim().min(1).max(100),
  service: z.string().trim().min(1).max(100),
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

  return NextResponse.json({ rules });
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
    const rule = body.id
      ? await prisma.pricingRule.update({
          where: { id: body.id },
          data: body,
        })
      : await prisma.pricingRule.create({ data: body });

    await recordAudit({
      actorId: authorization.session!.user.id,
      action: body.id ? "pricing.updated" : "pricing.created",
      entityType: "pricingRule",
      entityId: rule.id,
      changes: body,
    });

    return NextResponse.json({ rule }, { status: body.id ? 200 : 201 });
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
