import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiError, badRequest } from "@/lib/http";
import { requireManager } from "@/lib/permissions";
import { createPaymentReceiptPdf } from "@/lib/receipt";
import { getLandlordConfiguration } from "@/lib/contract-settings";
import { PaymentRecordStatus } from "@prisma/client";

type Context = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_request: Request, context: Context) {
  try {
    await requireManager();
    const { id } = await context.params;
    const [payment, settings, landlord] = await Promise.all([
      prisma.payment.findUnique({ where: { id }, include: { booking: true } }),
      prisma.receiptSettings.findUnique({ where: { id: "default" } }),
      getLandlordConfiguration(),
    ]);
    if (!payment) return badRequest("Pagamento não encontrado.", 404);
    if (payment.status !== PaymentRecordStatus.RECEBIDO) return badRequest("Este pagamento foi cancelado e não pode gerar recibo.", 409);
    const pdf = await createPaymentReceiptPdf(payment, landlord, settings?.signatureData ?? null);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="recibo-rancho-grugel-' + payment.id + '.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}

