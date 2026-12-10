import { redirect } from "next/navigation";
import { UsersManager } from "@/components/users-manager";
import { requireUser } from "@/lib/permissions";

export default async function UsersPage() {
  const user = await requireUser();
  if (user.role === "USER") redirect("/dashboard");
  return <UsersManager actorRole={user.role} />;
}
