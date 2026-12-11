import { Receipts } from "@/components/receipts";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/permissions";

export default async function ReceiptsPage() {
  const user = await requireUser();
  if (user.role === "USER") redirect("/dashboard");
  return <Receipts />;
}
