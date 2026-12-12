import { NextResponse } from "next/server";
import { PaymentRecordStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { refreshBookingPaymentStatus } from "@/lib/payment-accounting";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  try {
    await requireManager();
    const { id } = await context.params;
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUniqueOrThrow({ where: { id }, include: { booking: true } });
      if (payment.status === PaymentRecordStatus.CANCELADO) return { error: "Este pagamento já está cancelado.", status: 409 };
      const remaining = await tx.payment.aggregate({
        where: { bookingId: payment.bookingId, status: PaymentRecordStatus.RECEBIDO, id: { not: id } },
        _sum: { amount: true },
      });
      if (Number(payment.booking.refundAmount) > Number(remaining._sum.amount || 0) + 0.005) {
        return { error: "O cancelamento deixaria o total recebido abaixo do valor já devolvido.", status: 409 };
      }
      await tx.payment.update({
        where: { id },
        data: { status: PaymentRecordStatus.CANCELADO, canceledAt: new Date() },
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

