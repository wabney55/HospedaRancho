import { Receipts } from "@/components/receipts";
import { requireUser } from "@/lib/permissions";

export default async function ReceiptsPage() {
  const user = await requireUser();
  return <Receipts role={user.role} />;
}

