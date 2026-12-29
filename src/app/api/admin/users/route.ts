import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffRole, recordAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import {
  assignableRoles,
  canChangeRole,
  canDeleteMember,
  MANAGER_ROLES,
} from "@/lib/roles";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  id: z.string().cuid(),
  role: z.enum(assignableRoles),
});

const deleteSchema = z.object({
  id: z.string().cuid(),
  confirmEmail: z.string().trim().min(1),
});

const memberSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isInitialAdmin: true,
  isEmailVerified: true,
  createdAt: true,
} as const;

function denied(status: 401 | 403) {
  return NextResponse.json(
    { error: status === 401 ? "Unauthorized" : "Forbidden" },
    { status }
  );
}

export async function GET() {
  const authorization = await requireStaffRole(MANAGER_ROLES);
  if (authorization.status !== 200) return denied(authorization.status);

  try {
    const users = await prisma.user.findMany({
      select: memberSelect,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ users });
  } catch (error) {
    console.error("Failed to load members:", error);
    return NextResponse.json(
      { error: "Failed to load members" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const authorization = await requireStaffRole(MANAGER_ROLES);
  if (authorization.status !== 200) return denied(authorization.status);
  const actor = authorization.session.user;

  try {
    const body = updateSchema.parse(await request.json());
    const current = await prisma.user.findUnique({
      where: { id: body.id },
      select: memberSelect,
    });

    if (!current) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }
    if (!canChangeRole(actor, current, body.role)) {
      return NextResponse.json(
        { error: "You are not allowed to make this role change" },
        { status: 403 }
      );
    }

    // Matching on the role we checked stops a concurrent change slipping past.
    const updated = await prisma.user.updateMany({
      where: { id: current.id, role: current.role },
      data: { role: body.role },
    });
    if (updated.count === 0) {
      return NextResponse.json(
        { error: "This member was just changed. Reload and try again." },
        { status: 409 }
      );
    }

    await recordAudit({
      actorId: actor.id,
      action: "user.role.updated",
      entityType: "user",
      entityId: current.id,
      changes: {
        before: { role: current.role },
        after: { role: body.role },
      },
    });

    return NextResponse.json({ user: { ...current, role: body.role } });
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Invalid role update" },
        { status: 400 }
      );
    }

    console.error("Failed to update member role:", error);
    return NextResponse.json(
      { error: "Failed to update member role" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const authorization = await requireStaffRole(["ADMIN"]);
  if (authorization.status !== 200) return denied(authorization.status);
  const actor = authorization.session.user;

  try {
    const body = deleteSchema.parse(await request.json());
    const target = await prisma.user.findUnique({
      where: { id: body.id },
      select: memberSelect,
    });

    if (!target) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }
    if (!canDeleteMember(actor, target)) {
      return NextResponse.json(
        { error: "This account cannot be deleted" },
        { status: 403 }
      );
    }
    if (body.confirmEmail.toLowerCase() !== target.email.toLowerCase()) {
      return NextResponse.json(
        { error: "The email does not match this member" },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      // No relation to User, so this table is not covered by the cascades.
      prisma.notificationDelivery.deleteMany({ where: { userId: target.id } }),
      prisma.user.delete({ where: { id: target.id } }),
      prisma.auditLog.create({
        data: {
          actorId: actor.id,
          action: "user.deleted",
          entityType: "user",
          entityId: target.id,
          changes: { before: { role: target.role } },
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Invalid delete request" },
        { status: 400 }
      );
    }

    console.error("Failed to delete member:", error);
    return NextResponse.json(
      { error: "Failed to delete member" },
      { status: 500 }
    );
  }
}
