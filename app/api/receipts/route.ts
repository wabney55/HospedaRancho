import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { monthRange } from "@/lib/dates";
import { apiError, badRequest } from "@/lib/http";
import { requireUser } from "@/lib/permissions";
import { PaymentRecordStatus } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    await requireUser();
    const month = request.nextUrl.searchParams.get("month");
    if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return badRequest("Informe um mês válido.");
    const range = monthRange(month || undefined);
    const bookings = await prisma.booking.findMany({
      where: {
        payments: {
          some: { paidAt: { gte: range.start, lt: range.end }, status: PaymentRecordStatus.RECEBIDO },
        },
      },
      select: {
        id: true,
        clientName: true,
        startDate: true,
        endDate: true,
        totalDays: true,
        payments: {
          where: { status: PaymentRecordStatus.RECEBIDO },
          select: { id: true, amount: true, paidAt: true, method: true, note: true },
          orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
        },
      },
      take: 250,
    });
    const receipts = bookings
      .map((booking) => {
        const payments = booking.payments.map((payment) => ({ ...payment, amount: Number(payment.amount) }));
        return {
          id: booking.id,
          amount: payments.reduce((sum, payment) => sum + payment.amount, 0),
          paymentCount: payments.length,
          paidAt: payments.at(-1)?.paidAt ?? null,
          methods: [...new Set(payments.map((payment) => payment.method))],
          booking: {
            id: booking.id,
            clientName: booking.clientName,
            startDate: booking.startDate,
            endDate: booking.endDate,
            totalDays: booking.totalDays,
          },
        };
      })
      .sort((a, b) => (b.paidAt?.getTime() ?? 0) - (a.paidAt?.getTime() ?? 0));
    return NextResponse.json({
      receipts,
    });
  } catch (error) {
    return apiError(error);
  }
}

