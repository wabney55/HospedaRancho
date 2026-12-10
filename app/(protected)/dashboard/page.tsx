import { Dashboard } from "@/components/dashboard";
import { requireUser } from "@/lib/permissions";

export default async function DashboardPage() {
  const user = await requireUser();
  return <Dashboard role={user.role} />;
}
