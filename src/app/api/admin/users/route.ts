import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({
  id: z.string().cuid(),
  role: z.enum(["USER", "OPERATIONS", "SUPPORT", "ADMIN"]),
});

export async function GET() {
  const authorization = await requireStaffRole(["ADMIN"]);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isEmailVerified: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ users });
}

export async function PATCH(request: Request) {
  const authorization = await requireStaffRole(["ADMIN"]);

  if (authorization.status !== 200) {
    return NextResponse.json(
      { error: authorization.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: authorization.status }
    );
  }

  try {
    const body = updateSchema.parse(await request.json());
    const current = await prisma.user.findUnique({
      where: { id: body.id },
    });

    if (!current) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    const user = await prisma.user.update({
      where: { id: current.id },
      data: { role: body.role },
    });

    await recordAudit({
      actorId: authorization.session!.user.id,
      action: "user.role.updated",
      entityType: "user",
      entityId: user.id,
      changes: {
        before: { role: current.role },
        after: { role: body.role },
      },
    });

    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: "Invalid role update",
          issues: error.issues,
        },
        { status: 400 }
      );
    }

    console.error("Failed to update user role:", error);
    return NextResponse.json(
      { error: "Failed to update user role" },
      { status: 500 }
    );
  }
}
