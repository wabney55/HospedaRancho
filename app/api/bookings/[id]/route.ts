import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus, PaymentType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireManager, requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { addDays, parseDay, paymentStatus as calculatePaymentStatus } from "@/lib/dates";
import { getAvailabilityIssue } from "@/lib/availability";
import { bookingSchema } from "@/lib/validation";
import { PaymentRecordStatus } from "@prisma/client";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: Context) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const booking = await prisma.booking.findUniqueOrThrow({
      where: { id },
      include: { payments: { orderBy: { paidAt: "desc" } } },
    });
    const totalPaid = booking.payments
      .filter((payment) => payment.status === PaymentRecordStatus.RECEBIDO)
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
    return NextResponse.json({
      booking: {
        ...booking,
        totalValue: Number(booking.totalValue),
        dailyValue: Number(booking.dailyValue),
        signalValue: Number(booking.signalValue),
        refundAmount: Number(booking.refundAmount),
        cashRetained: Math.max(0, totalPaid - Number(booking.refundAmount)),
        totalPaid,
        balance: booking.status === "CANCELADO" ? 0 : Math.max(0, Number(booking.totalValue) - totalPaid),
        payments: booking.payments
          .filter((payment) => user.role !== "USER" || payment.status === PaymentRecordStatus.RECEBIDO)
          .map((payment) => ({ ...payment, amount: Number(payment.amount) })),
      },
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: NextRequest, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    const parsed = bookingSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Confira os dados obrigatórios do agendamento.");
    const input = parsed.data;
    const current = await prisma.booking.findUniqueOrThrow({ where: { id } });
    if (current.status === "CANCELADO" || current.status === "CONCLUIDO" || current.status === "REJEITADO") {
      return badRequest("Este agendamento não pode mais ser alterado.", 409);
    }
    const startDate = parseDay(input.startDate);
    const endDate = addDays(startDate, input.totalDays);
    const issue = await getAvailabilityIssue(startDate, input.totalDays, id);
    if (issue) return badRequest(issue.kind === "blocked-day" ? "O período inclui um dia da semana bloqueado." : "O período já possui uma reserva ou solicitação.", 409);
    if (input.paymentType === "SIGNAL_50_50" && (!input.signalPaymentDate || !input.remainingPaymentDate)) {
      return badRequest("Informe a data prevista do sinal e do restante.");
    }
    if (input.paymentType === "FULL_100" && !input.fullPaymentDate) {
      return badRequest("Informe a data do pagamento integral.");
    }
    const paid = await prisma.payment.aggregate({ where: { bookingId: id, status: PaymentRecordStatus.RECEBIDO }, _sum: { amount: true } });
    const totalPaid = Number(paid._sum.amount || 0);
    if (totalPaid > input.totalValue + 0.005) {
      return badRequest("O valor total não pode ficar abaixo dos pagamentos já registrados.", 409);
    }
    const booking = await prisma.booking.update({
      where: { id },
      data: {
        clientName: input.clientName,
        clientPhone: input.clientPhone,
        clientRG: input.clientRG || null,
        clientCPF: input.clientCPF || null,
        clientAddress: input.clientAddress || null,
        clientCity: input.clientCity || null,
        clientState: input.clientState || null,
        clientNeighborhood: input.clientNeighborhood || null,
        clientNumber: input.clientNumber || null,
        startDate,
        endDate,
        totalDays: input.totalDays,
        checkInTime: input.checkInTime,
        checkOutTime: input.checkOutTime,
        totalValue: input.totalValue,
        dailyValue: input.totalValue / input.totalDays,
        signalValue: input.paymentType === "SIGNAL_50_50" ? input.signalValue : input.totalValue,
        paymentStatus: calculatePaymentStatus(input.totalValue, totalPaid, input.paymentType === "SIGNAL_50_50" ? input.signalValue : input.totalValue),
        paymentType: input.paymentType as PaymentType,
        signalPaymentDate: input.signalPaymentDate ? parseDay(input.signalPaymentDate) : null,
        remainingPaymentDate: input.remainingPaymentDate ? parseDay(input.remainingPaymentDate) : null,
        fullPaymentDate: input.fullPaymentDate ? parseDay(input.fullPaymentDate) : null,
        cancellationDeadline: input.cancellationDeadline ? parseDay(input.cancellationDeadline) : null,
      },
    });
    return NextResponse.json({ booking: { id: booking.id } });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  try {
    await requireManager();
    const { id } = await context.params;
    await prisma.booking.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

