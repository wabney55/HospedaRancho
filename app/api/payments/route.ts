import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { monthRange } from "@/lib/dates";

export async function GET(request: NextRequest) {
  try {
    await requireManager();
    const month = request.nextUrl.searchParams.get("month");
    if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return badRequest("Informe um mês válido.");
    const range = monthRange(month || undefined);
    const records = await prisma.payment.findMany({
      where: { paidAt: { gte: range.start, lt: range.end } },
      include: {
        booking: { select: { id: true, clientName: true, startDate: true, endDate: true, totalDays: true, status: true } },
      },
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      take: 500,
    });
    return NextResponse.json({
      payments: records.map((payment) => ({ ...payment, amount: Number(payment.amount) })),
    });
  } catch (error) {
    return apiError(error);
  }
}

