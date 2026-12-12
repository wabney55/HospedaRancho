import Link from "next/link";
import { CircleDollarSign, FileText } from "lucide-react";

export function FinanceTabs({ active, role }: { active: "payments" | "receipts"; role: string }) {
  const paymentsLabel = role === "USER" ? "Recebimentos" : "Pagamentos";
  return <nav className="finance-tabs" aria-label="Seções do financeiro">
    <Link href="/financeiro" className={active === "payments" ? "finance-tab active" : "finance-tab"} aria-current={active === "payments" ? "page" : undefined}>
      <CircleDollarSign size={15} /> {paymentsLabel}
    </Link>
    <Link href="/recibos" className={active === "receipts" ? "finance-tab active" : "finance-tab"} aria-current={active === "receipts" ? "page" : undefined}>
      <FileText size={15} /> Recibos
    </Link>
  </nav>;
}

