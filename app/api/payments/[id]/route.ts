import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, PaymentRecordStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireManager, requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { parseDay } from "@/lib/dates";
import { paymentSchema } from "@/lib/validation";
import { refreshBookingPaymentStatus } from "@/lib/payment-accounting";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    const parsed = paymentSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Informe um valor positivo e os dados válidos do pagamento.");

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUniqueOrThrow({ where: { id }, include: { booking: true } });
      if (payment.status !== PaymentRecordStatus.RECEBIDO) return { error: "Pagamentos cancelados não podem ser editados.", status: 409 };
      const otherPayments = await tx.payment.aggregate({
        where: { bookingId: payment.bookingId, status: PaymentRecordStatus.RECEBIDO, id: { not: id } },
        _sum: { amount: true },
      });
      const newTotal = Number(otherPayments._sum.amount || 0) + parsed.data.amount;
      if (newTotal > Number(payment.booking.totalValue) + 0.005) {
        return { error: "O valor editado ultrapassa o total do agendamento.", status: 409 };
      }
      if (payment.booking.status === "CANCELADO" && Number(payment.booking.refundAmount) > newTotal + 0.005) {
        return { error: "O valor recebido não pode ficar abaixo do que já foi devolvido.", status: 409 };
      }
      await tx.payment.update({
        where: { id },
        data: {
          amount: parsed.data.amount,
          paidAt: parseDay(parsed.data.paidAt),
          method: parsed.data.method as PaymentMethod,
          note: parsed.data.note || null,
        },
      });
      await refreshBookingPaymentStatus(tx, payment.bookingId);
      return { ok: true };
    });
    if ("error" in result && result.error) return badRequest(result.error, result.status ?? 409);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: Context) {
  try {
    await requireManager();
    const { id } = await context.params;
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUniqueOrThrow({ where: { id }, include: { booking: true } });
      if (payment.status === PaymentRecordStatus.RECEBIDO) {
        const remaining = await tx.payment.aggregate({
          where: { bookingId: payment.bookingId, status: PaymentRecordStatus.RECEBIDO, id: { not: id } },
          _sum: { amount: true },
        });
        if (Number(payment.booking.refundAmount) > Number(remaining._sum.amount || 0) + 0.005) {
          return { error: "A exclusão deixaria o total recebido abaixo do valor já devolvido.", status: 409 };
        }
      }
      await tx.payment.delete({ where: { id } });
      await refreshBookingPaymentStatus(tx, payment.bookingId);
      return { ok: true };
    });
    if ("error" in result && result.error) return badRequest(result.error, result.status ?? 409);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

