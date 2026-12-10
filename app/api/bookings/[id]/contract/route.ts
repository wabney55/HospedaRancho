import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { createContractDocx, createContractPdf } from "@/lib/contract";
import { getLandlordConfiguration } from "@/lib/contract-settings";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Context) {
  try {
    await requireUser();
    const { id } = await context.params;
    const format = request.nextUrl.searchParams.get("format") || "pdf";
    if (format !== "pdf" && format !== "docx") return badRequest("Formato inválido.");
    const [booking, landlord] = await Promise.all([
      prisma.booking.findUniqueOrThrow({ where: { id } }),
      getLandlordConfiguration(),
    ]);
    if (!landlord) {
      return badRequest("Configure os dados do locador em Configurações antes de gerar contratos.", 422);
    }
    if (booking.status !== "CONFIRMADO") return badRequest("Confirme o agendamento antes de gerar o contrato.", 409);
    if (
      !booking.clientRG ||
      !booking.clientCPF ||
      !booking.clientAddress ||
      !booking.clientCity ||
      !booking.clientState ||
      !booking.clientNeighborhood ||
      !booking.clientNumber
    ) {
      return badRequest("Preencha RG, CPF/CNPJ e o endereço completo para gerar o contrato.", 422);
    }
    if (!booking.cancellationDeadline) {
      return badRequest("Informe a data limite para desistência do LOCATÁRIO (cláusula 6.1) antes de gerar o contrato.", 422);
    }
    if (
      Number(booking.totalValue) <= 0 ||
      (booking.paymentType === "SIGNAL_50_50" && (!booking.signalPaymentDate || !booking.remainingPaymentDate)) ||
      (booking.paymentType === "FULL_100" && !booking.fullPaymentDate)
    ) {
      return badRequest("Complete o valor e as datas de pagamento antes de gerar o contrato.", 422);
    }
    if (booking.paymentType === "FULL_100" && booking.paymentStatus !== "PAGO_TOTAL") {
      return badRequest("Registre o pagamento integral antes de gerar o contrato nesta forma de pagamento.", 409);
    }
    const generatedAt = new Date();
    const file =
      format === "docx"
        ? await createContractDocx(booking, landlord, generatedAt)
        : await createContractPdf(booking, landlord, generatedAt);
    await prisma.booking.update({
      where: { id },
      data: { contractGenerated: true, contractGeneratedAt: generatedAt },
    });
    const contentType =
      format === "docx"
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "application/pdf";
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": 'attachment; filename="contrato-rancho-grugel-' + id + "." + (format === "docx" ? "docx" : "pdf") + '"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
