import { requireStaffPage } from "@/lib/admin";
import { MANAGER_ROLES } from "@/lib/roles";

export default async function StaffsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireStaffPage(MANAGER_ROLES);
  return children;
}
