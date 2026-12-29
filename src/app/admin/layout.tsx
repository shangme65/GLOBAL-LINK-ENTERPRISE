import { requireStaffPage } from "@/lib/admin";
import { STAFF_ROLES } from "@/lib/roles";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireStaffPage(STAFF_ROLES);
  return children;
}
