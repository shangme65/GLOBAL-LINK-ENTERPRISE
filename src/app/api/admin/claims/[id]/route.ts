import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { STAFF_ROLES } from "@/lib/roles";

const updateSchema = z.object({
  status: z.enum(["submitted", "reviewing", "approved", "rejected", "resolved"]),
  resolution: z.string().trim().max(2000).optional(),
});

const allowedTransitions: Record<string, readonly string[]> = {
  submitted: ["reviewing", "approved", "rejected"],
  reviewing: ["approved", "rejected"],
  approved: ["resolved"],
  rejected: [],
  resolved: [],
};

type RouteContext = {
  params: { id: string };
};

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  const authorization = await requireStaffRole(STAFF_ROLES);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const body = updateSchema.parse(await request.json());
    const current = await prisma.claim.findUnique({
      where: { id: context.params.id },
    });

    if (!current) {
      return NextResponse.json(
        { error: "Claim not found" },
        { status: 404 }
      );
    }

    if (
      body.status !== current.status &&
      !allowedTransitions[current.status]?.includes(body.status)
    ) {
      return NextResponse.json(
        {
          error: `Cannot transition claim from ${current.status} to ${body.status}`,
        },
        { status: 409 }
      );
    }

    if (
      ["rejected", "resolved"].includes(body.status) &&
      !body.resolution?.trim()
    ) {
      return NextResponse.json(
        { error: "A resolution is required to reject or resolve a claim" },
        { status: 400 }
      );
    }

    const claim = await prisma.claim.update({
      where: { id: current.id },
      data: body,
    });

    await recordAudit({
      actorId: authorization.session!.user.id,
      action: "claim.updated",
      entityType: "claim",
      entityId: claim.id,
      changes: {
        before: {
          status: current.status,
          resolution: current.resolution,
        },
        after: body,
      },
    });

    return NextResponse.json({ claim });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid claim update",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    console.error("Failed to update claim:", error);
    return NextResponse.json(
      { error: "Failed to update claim" },
      { status: 500 }
    );
  }
}
