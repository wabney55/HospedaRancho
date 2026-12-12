import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { monthRange } from "@/lib/dates";
import { apiError, badRequest } from "@/lib/http";
import { requireManager } from "@/lib/permissions";
import { PaymentRecordStatus } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    await requireManager();
    const month = request.nextUrl.searchParams.get("month");
    if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return badRequest("Informe um mês válido.");
    const range = monthRange(month || undefined);
    const payments = await prisma.payment.findMany({
      where: { paidAt: { gte: range.start, lt: range.end }, status: PaymentRecordStatus.RECEBIDO },
      include: {
        booking: {
          select: { id: true, clientName: true, startDate: true, endDate: true, totalDays: true },
        },
      },
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      take: 250,
    });
    return NextResponse.json({
      receipts: payments.map((payment) => ({
        id: payment.id,
        amount: Number(payment.amount),
        paidAt: payment.paidAt,
        method: payment.method,
        note: payment.note,
        booking: payment.booking,
      })),
    });
  } catch (error) {
    return apiError(error);
  }
}

