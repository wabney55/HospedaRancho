import { Role } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export type CurrentUser = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  role: Role;
  isActive: boolean;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, username: true, name: true, email: true, role: true, isActive: true },
  });
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !user.isActive) throw new Error("UNAUTHENTICATED");
  return user;
}

export async function requireManager(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export async function requireSuperAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN") throw new Error("FORBIDDEN");
  return user;
}

export function isFinancialAdmin(user: Pick<CurrentUser, "role">) {
  return user.role === Role.ADMIN || user.role === Role.SUPER_ADMIN;
}
