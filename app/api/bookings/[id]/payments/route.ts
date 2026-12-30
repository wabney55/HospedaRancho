import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, PaymentRecordStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { paymentSchema } from "@/lib/validation";
import { paymentStatus, parseDay } from "@/lib/dates";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const parsed = paymentSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Informe um valor positivo e a data do pagamento.");
    const paidAt = parseDay(parsed.data.paidAt);
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id} FOR UPDATE`;
      const booking = await tx.booking.findUniqueOrThrow({ where: { id } });
      if (booking.status !== "CONFIRMADO") return { error: "Só é possível registrar pagamentos em agendamentos confirmados." as const };
      if (Number(booking.totalValue) <= 0) return { error: "Defina o valor total do agendamento antes de registrar um pagamento." as const };
      const current = await tx.payment.aggregate({ where: { bookingId: id, status: PaymentRecordStatus.RECEBIDO }, _sum: { amount: true } });
      const alreadyPaid = Number(current._sum.amount || 0);
      if (alreadyPaid + parsed.data.amount > Number(booking.totalValue) + 0.005) return { error: "Esse pagamento ultrapassa o saldo restante." as const };
      await tx.payment.create({
        data: {
          bookingId: id,
          amount: parsed.data.amount,
          paidAt,
          method: parsed.data.method as PaymentMethod,
          note: parsed.data.note || null,
          createdById: user.id,
        },
      });
      const totalPaid = alreadyPaid + parsed.data.amount;
      const status = paymentStatus(Number(booking.totalValue), totalPaid, Number(booking.signalValue));
      const allPayments = await tx.payment.findMany({
        where: { bookingId: id, status: PaymentRecordStatus.RECEBIDO },
        orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
      });
      let cumulative = 0;
      let signalDate: Date | undefined;
      let fullDate: Date | undefined;
      for (const payment of allPayments) {
        cumulative += Number(payment.amount);
        if (!signalDate && cumulative >= Number(booking.signalValue) - 0.005) signalDate = payment.paidAt;
        if (!fullDate && cumulative >= Number(booking.totalValue) - 0.005) fullDate = payment.paidAt;
      }
      await tx.booking.update({
        where: { id },
        data: {
          paymentStatus: status,
          ...(booking.paymentType === "FULL_100" && fullDate ? { fullPaymentDate: fullDate } : {}),
          ...(booking.paymentType === "SIGNAL_50_50" && signalDate ? { signalPaymentDate: signalDate } : {}),
          ...(booking.paymentType === "SIGNAL_50_50" && fullDate ? { remainingPaymentDate: fullDate } : {}),
        },
      });
      return { ok: true as const };
    });
    if (result.error) return badRequest(result.error, 409);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

