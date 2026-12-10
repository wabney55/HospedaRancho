import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/permissions";
import { AppShell } from "@/components/app-shell";

export default async function ProtectedLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  if (!user || !user.isActive) redirect("/login");
  return <AppShell user={user}>{children}</AppShell>;
}
