import { NextRequest, NextResponse } from "next/server";
import { BookingStatus, PaymentMethod, PaymentRecordStatus, PaymentStatus, PaymentType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { addDays, monthRange, parseDay, todayDate } from "@/lib/dates";
import { getAvailabilityIssue, lockAvailability } from "@/lib/availability";
import { bookingSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const query = request.nextUrl.searchParams;
    const month = query.get("month") || undefined;
    const status = query.get("status") || undefined;
    const paymentStatus = query.get("paymentStatus") || undefined;
    const search = query.get("q")?.trim();
    const range = monthRange(month);
    const where = {
      ...(month ? { startDate: { lt: range.end }, endDate: { gt: range.start } } : {}),
      ...(status && Object.values(BookingStatus).includes(status as BookingStatus)
        ? { status: status as BookingStatus }
        : {}),
      ...(paymentStatus && Object.values(PaymentStatus).includes(paymentStatus as PaymentStatus)
        ? { paymentStatus: paymentStatus as PaymentStatus }
        : {}),
      ...(search ? { clientName: { contains: search, mode: "insensitive" as const } } : {}),
    };
    const records = await prisma.booking.findMany({
      where,
      orderBy: [{ startDate: "asc" }, { createdAt: "desc" }],
      include: { payments: { where: { status: PaymentRecordStatus.RECEBIDO } } },
    });
    const bookings = records.map((booking) => {
      const base = {
        id: booking.id,
        clientName: booking.clientName,
        clientPhone: booking.clientPhone,
        startDate: booking.startDate,
        endDate: booking.endDate,
        totalDays: booking.totalDays,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        checkInTime: booking.checkInTime,
        checkOutTime: booking.checkOutTime,
        createdAt: booking.createdAt,
      };
      if (user.role === "USER") return base;
      const payments = booking.payments;
      const totalPaid = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      const refundAmount = Number(booking.refundAmount);
      return {
        ...base,
        totalValue: Number(booking.totalValue),
        totalPaid,
        refundAmount,
        cashRetained: Math.max(0, totalPaid - refundAmount),
        balance: booking.status === "CANCELADO" ? 0 : Math.max(0, Number(booking.totalValue) - totalPaid),
      };
    });
    return NextResponse.json({ bookings });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireUser();
    const parsed = bookingSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Confira os dados obrigatórios do agendamento.");
    const input = parsed.data;
    const startDate = parseDay(input.startDate);
    if (startDate < parseDay(todayDate())) return badRequest("Não é possível criar um agendamento com data de entrada passada.");
    const endDate = addDays(startDate, input.totalDays);
    if (input.paymentType === "SIGNAL_50_50" && (!input.signalPaymentDate || !input.remainingPaymentDate)) {
      return badRequest("Informe a data prevista do sinal e do restante.");
    }
    if (input.paymentType === "FULL_100" && !input.fullPaymentDate) {
      return badRequest("Informe a data do pagamento integral.");
    }
    const result = await prisma.$transaction(async (tx) => {
      await lockAvailability(tx);
      const issue = await getAvailabilityIssue(startDate, input.totalDays, undefined, tx);
      if (issue) return { issue };
      const booking = await tx.booking.create({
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
        paymentType: input.paymentType as PaymentType,
        paymentStatus: input.paymentType === "FULL_100" ? PaymentStatus.PAGO_TOTAL : PaymentStatus.PENDENTE,
        signalPaymentDate: input.signalPaymentDate ? parseDay(input.signalPaymentDate) : null,
        remainingPaymentDate: input.remainingPaymentDate ? parseDay(input.remainingPaymentDate) : null,
        fullPaymentDate: input.fullPaymentDate ? parseDay(input.fullPaymentDate) : null,
        cancellationDeadline: input.cancellationDeadline ? parseDay(input.cancellationDeadline) : null,
        status: BookingStatus.CONFIRMADO,
        ...(input.paymentType === "FULL_100"
          ? {
              payments: {
                create: {
                  amount: input.totalValue,
                  paidAt: parseDay(input.fullPaymentDate || input.startDate),
                  method: input.initialPaymentMethod as PaymentMethod,
                  createdById: actor.id,
                },
              },
            }
          : {}),
        },
      });
      return { booking };
    });
    if (result.issue) return badRequest(result.issue.kind === "blocked-day" ? "O período inclui um dia da semana bloqueado." : "O período já possui uma reserva ou solicitação.", 409);
    const { booking } = result;
    return NextResponse.json({ booking: { id: booking.id } }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

