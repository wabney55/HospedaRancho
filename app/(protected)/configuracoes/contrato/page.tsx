import { redirect } from "next/navigation";
import { ContractSettingsForm } from "@/components/contract-settings-form";
import { requireUser } from "@/lib/permissions";

export default async function ContractSettingsPage() {
  const user = await requireUser();
  if (user.role === "USER") redirect("/configuracoes");
  return <ContractSettingsForm />;
}
