import { redirect } from "next/navigation";
import { FinancePayments } from "@/components/finance-payments";
import { requireUser } from "@/lib/permissions";

export default async function FinancePage() {
  const user = await requireUser();
  if (user.role === "USER") redirect("/dashboard");
  return <FinancePayments />;
}

