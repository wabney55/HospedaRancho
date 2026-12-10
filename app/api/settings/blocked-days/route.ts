import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";

export async function GET() {
  try {
    await requireUser();
    const rows = await prisma.blockedDay.findMany();
    const blocked = new Set(rows.filter((item) => item.isBlocked).map((item) => item.dayOfWeek));
    return NextResponse.json({ blockedDays: Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, isBlocked: blocked.has(dayOfWeek) })) });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireUser();
    const body = await request.json();
    const values: unknown = body.blockedDays;
    if (!Array.isArray(values) || values.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
      return badRequest("Selecione dias da semana válidos.");
    }
    const blocked = new Set<number>(values);
    await prisma.$transaction(
      Array.from({ length: 7 }, (_, dayOfWeek) =>
        prisma.blockedDay.upsert({
          where: { dayOfWeek },
          create: { dayOfWeek, isBlocked: blocked.has(dayOfWeek) },
          update: { isBlocked: blocked.has(dayOfWeek) },
        }),
      ),
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
