import { PaymentRecordStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { paymentStatus } from "@/lib/dates";

export async function refreshBookingPaymentStatus(tx: Prisma.TransactionClient, bookingId: string) {
  const booking = await tx.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: { totalValue: true, signalValue: true },
  });
  const payments = await tx.payment.findMany({
    where: { bookingId, status: PaymentRecordStatus.RECEBIDO },
    select: { amount: true },
  });
  const totalPaid = payments.reduce((sum, item) => sum + Number(item.amount), 0);
  await tx.booking.update({
    where: { id: bookingId },
    data: { paymentStatus: paymentStatus(Number(booking.totalValue), totalPaid, Number(booking.signalValue)) },
  });
  return totalPaid;
}

