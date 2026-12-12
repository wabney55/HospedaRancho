import { FinancePayments } from "@/components/finance-payments";
import { requireUser } from "@/lib/permissions";

export default async function FinancePage() {
  const user = await requireUser();
  return <FinancePayments role={user.role} />;
}

