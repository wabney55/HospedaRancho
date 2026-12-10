import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { userUpdateSchema } from "@/lib/validation";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  try {
    const actor = await requireManager();
    const { id } = await context.params;
    const target = await prisma.user.findUniqueOrThrow({ where: { id } });
    if (target.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") {
      return badRequest("O perfil do Super Admin é protegido.", 403);
    }
    const parsed = userUpdateSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Confira os dados do usuário.");
    const data = parsed.data;
    if (target.role === "SUPER_ADMIN" && (data.isActive === false || data.role !== undefined)) {
      return badRequest("O Super Admin não pode ser desativado nem ter permissões reduzidas.", 409);
    }
    const update = {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.email !== undefined ? { email: data.email || null } : {}),
      ...(data.role !== undefined ? { role: data.role } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      ...(data.password ? { password: await bcrypt.hash(data.password, 12) } : {}),
    };
    const user = await prisma.user.update({
      where: { id },
      data: update,
      select: { id: true, username: true, name: true, email: true, role: true, isActive: true },
    });
    return NextResponse.json({ user });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  try {
    const actor = await requireManager();
    const { id } = await context.params;
    const target = await prisma.user.findUniqueOrThrow({ where: { id } });
    if (target.role === "SUPER_ADMIN") {
      return badRequest("O Super Admin não pode ser excluído nem desativado.", 409);
    }
    if (actor.id === id) return badRequest("Não é possível desativar o próprio usuário.", 409);
    await prisma.user.update({ where: { id }, data: { isActive: false } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
