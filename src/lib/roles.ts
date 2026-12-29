export const roles = ["USER", "STAFF", "MODERATOR", "ADMIN"] as const;

export type Role = (typeof roles)[number];
export type StaffRole = Exclude<Role, "USER">;

// ADMIN is the owner. It is only created by /setup-admin, never assigned.
export const assignableRoles = ["USER", "STAFF", "MODERATOR"] as const;
export type AssignableRole = (typeof assignableRoles)[number];

export const STAFF_ROLES: readonly StaffRole[] = ["ADMIN", "MODERATOR", "STAFF"];
export const MANAGER_ROLES: readonly StaffRole[] = ["ADMIN", "MODERATOR"];

export const roleLabels: Record<Role, string> = {
  USER: "Member",
  STAFF: "Staff",
  MODERATOR: "Moderator",
  ADMIN: "Owner",
};

export type RoleActor = { id: string; role: string };
export type RoleTarget = { id: string; role: string; isInitialAdmin: boolean };

export function isStaff(role?: string | null) {
  return STAFF_ROLES.includes(role as StaffRole);
}

export function isManager(role?: string | null) {
  return MANAGER_ROLES.includes(role as StaffRole);
}

export function isOwner(role?: string | null) {
  return role === "ADMIN";
}

export function canChangeRole(
  actor: RoleActor,
  target: RoleTarget,
  nextRole: string
) {
  if (!assignableRoles.includes(nextRole as AssignableRole)) return false;
  if (actor.id === target.id || target.isInitialAdmin) return false;
  if (isOwner(actor.role)) return true;

  const moderatorCanManage = ["USER", "STAFF"];
  return (
    actor.role === "MODERATOR" &&
    moderatorCanManage.includes(target.role) &&
    moderatorCanManage.includes(nextRole)
  );
}

export function canDeleteMember(actor: RoleActor, target: RoleTarget) {
  return (
    isOwner(actor.role) && actor.id !== target.id && !target.isInitialAdmin
  );
}
