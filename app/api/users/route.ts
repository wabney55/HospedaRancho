import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { userCreateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const actor = await requireManager();
    const users = await prisma.user.findMany({
      where: actor.role === "ADMIN" ? { role: { not: "SUPER_ADMIN" } } : {},
      select: { id: true, username: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ users });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireManager();
    const parsed = userCreateSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Confira o nome, usuário, senha e perfil.");
    const data = parsed.data;
    if (data.username.toLowerCase() === "wabney_santos") return badRequest("Esse usuário está reservado ao Super Admin.", 409);
    const password = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        username: data.username,
        name: data.name,
        email: data.email || null,
        password,
        role: data.role,
      },
      select: { id: true, username: true, name: true, role: true, isActive: true },
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
