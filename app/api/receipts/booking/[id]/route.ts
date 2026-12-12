import { NextResponse } from "next/server";
import { PaymentRecordStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiError, badRequest } from "@/lib/http";
import { requireUser } from "@/lib/permissions";
import { createBookingReceiptPdf } from "@/lib/receipt";
import { getLandlordConfiguration } from "@/lib/contract-settings";

type Context = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_request: Request, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    const [booking, settings, landlord] = await Promise.all([
      prisma.booking.findUnique({
        where: { id },
        include: {
          payments: {
            where: { status: PaymentRecordStatus.RECEBIDO },
            select: { amount: true, paidAt: true, method: true },
            orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
          },
        },
      }),
      prisma.receiptSettings.findUnique({ where: { id: "default" } }),
      getLandlordConfiguration(),
    ]);
    if (!booking) return badRequest("Agendamento não encontrado.", 404);
    if (!booking.payments.length) return badRequest("Este agendamento ainda não tem pagamentos recebidos para emitir recibo.", 409);
    const pdf = await createBookingReceiptPdf({
      booking,
      payments: booking.payments.map((payment) => ({ ...payment, amount: Number(payment.amount) })),
    }, landlord, settings?.signatureData ?? null);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="recibo-rancho-grugel-' + booking.id + '.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}

