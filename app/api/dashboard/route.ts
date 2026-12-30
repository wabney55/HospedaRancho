import { NextRequest, NextResponse } from "next/server";
import { PaymentRecordStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser, isFinancialAdmin } from "@/lib/permissions";
import { apiError } from "@/lib/http";
import { monthRange, parseDay, todayDate } from "@/lib/dates";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const range = monthRange(request.nextUrl.searchParams.get("month") || undefined);
    const today = parseDay(todayDate());
    const [monthCount, nextBooking, unpaid, pastDueBookings, pendingCount] = await Promise.all([
      prisma.booking.count({ where: { startDate: { lt: range.end }, endDate: { gt: range.start }, status: { notIn: ["CANCELADO", "REJEITADO"] } } }),
      prisma.booking.findFirst({
        where: { status: "CONFIRMADO", startDate: { gte: today } },
        orderBy: { startDate: "asc" },
        select: { clientName: true, startDate: true, endDate: true, id: true },
      }),
      prisma.booking.findMany({
        where: { status: "CONFIRMADO", paymentStatus: { not: PaymentStatus.PAGO_TOTAL } },
        orderBy: { startDate: "asc" },
        select: { id: true, clientName: true, startDate: true, paymentStatus: true },
        take: 8,
      }),
      prisma.booking.findMany({
        where: {
          status: { in: ["CONFIRMADO", "CONCLUIDO"] },
          paymentStatus: { not: PaymentStatus.PAGO_TOTAL },
          endDate: { lt: today },
        },
        orderBy: { endDate: "asc" },
        select: { id: true, clientName: true, startDate: true, endDate: true, paymentStatus: true },
      }),
      prisma.booking.count({ where: { status: "PENDENTE_APROVACAO" } }),
    ]);
    const result: Record<string, unknown> = {
      monthCount,
      nextBooking,
      unpaid,
      pastDueBookings,
      pendingCount,
    };

    if (isFinancialAdmin(user)) {
      const [payments, confirmed, refundsThisMonth, allPayments, allRefunds] = await Promise.all([
        prisma.payment.findMany({
          where: { paidAt: { gte: range.start, lt: range.end }, status: PaymentRecordStatus.RECEBIDO },
          select: { amount: true },
        }),
        prisma.booking.findMany({
          where: { status: { in: ["CONFIRMADO", "CONCLUIDO"] }, paymentStatus: { not: PaymentStatus.PAGO_TOTAL } },
          include: { payments: { where: { status: PaymentRecordStatus.RECEBIDO }, select: { amount: true } } },
          orderBy: { startDate: "asc" },
        }),
        prisma.booking.aggregate({
          where: { status: "CANCELADO", refundedAt: { gte: range.start, lt: range.end } },
          _sum: { refundAmount: true },
        }),
        prisma.payment.aggregate({ where: { status: PaymentRecordStatus.RECEBIDO }, _sum: { amount: true } }),
        prisma.booking.aggregate({
          where: { status: "CANCELADO" },
          _sum: { refundAmount: true },
        }),
      ]);
      const totalReceived = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      const totalRefunded = Number(refundsThisMonth._sum.refundAmount || 0);
      const cashBalance = Math.max(0, Number(allPayments._sum.amount || 0) - Number(allRefunds._sum.refundAmount || 0));
      const debtors = confirmed
        .map((booking) => {
          const totalPaid = booking.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
          return {
            id: booking.id,
            clientName: booking.clientName,
            startDate: booking.startDate,
            paymentStatus: booking.paymentStatus,
            totalValue: Number(booking.totalValue),
            totalPaid,
            balance: Math.max(0, Number(booking.totalValue) - totalPaid),
          };
        })
        .filter((booking) => booking.balance > 0);
      result.financial = {
        totalReceived,
        totalRefunded,
        cashBalance,
        totalToReceive: debtors.reduce((sum, booking) => sum + booking.balance, 0),
        debtors,
      };
    }
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}

