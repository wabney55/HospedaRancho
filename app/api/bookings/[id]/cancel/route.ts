import { NextRequest, NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { parseDay } from "@/lib/dates";
import { cancellationSchema } from "@/lib/validation";
import { PaymentRecordStatus } from "@prisma/client";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    const parsed = cancellationSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Informe um valor de devolução válido.");
    const { refundAmount, refundedAt } = parsed.data;
    if (refundAmount > 0 && !refundedAt) return badRequest("Informe a data em que o valor foi devolvido.");

    const booking = await prisma.booking.findUniqueOrThrow({
      where: { id },
      include: { payments: { where: { status: PaymentRecordStatus.RECEBIDO }, select: { amount: true } } },
    });
    const totalPaid = booking.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    if (refundAmount > totalPaid + 0.005) {
      return badRequest("O valor devolvido não pode ser maior que o total recebido.", 409);
    }

    await prisma.booking.update({
      where: { id },
      data: {
        status: BookingStatus.CANCELADO,
        refundAmount,
        refundedAt: refundAmount > 0 && refundedAt ? parseDay(refundedAt) : null,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

