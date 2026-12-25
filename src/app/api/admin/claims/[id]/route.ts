import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({
  status: z.enum(["submitted", "reviewing", "approved", "rejected", "resolved"]),
  resolution: z.string().trim().max(2000).optional(),
});

type RouteContext = {
  params: { id: string };
};

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  const authorization = await requireStaffRole(["ADMIN", "SUPPORT"]);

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
