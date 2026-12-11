import PDFDocument from "pdfkit";
import type { Payment, Booking } from "@prisma/client";
import { dateLabel, parseDay, todayDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { paymentMethodLabel } from "@/lib/payment-methods";
import type { LandlordConfiguration } from "@/lib/contract-settings";

type ReceiptPayment = Payment & { booking: Booking };

export async function createPaymentReceiptPdf(
  payment: ReceiptPayment,
  landlord: LandlordConfiguration | null,
  signatureData: string | null,
) {
  const doc = new PDFDocument({ size: "A4", margins: { top: 54, bottom: 54, left: 58, right: 58 } });
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const receiver = landlord?.name || "Rancho Grugel";
  const signatureMatch = signatureData?.match(/^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/);
  const signature = signatureMatch ? Buffer.from(signatureMatch[1], "base64") : null;

  doc.roundedRect(58, 48, 479, 78, 12).fill("#193f32");
  doc.fillColor("#ffffff").font("Times-Bold").fontSize(20).text("RECIBO DE PAGAMENTO", 76, 70, { width: 443, align: "center" });
  doc.fillColor("#6c776f").font("Times-Roman").fontSize(10).text("Rancho Grugel · Indiavaí, Mato Grosso", 58, 139, { width: 479, align: "center" });

  doc.fillColor("#263a30").font("Times-Roman").fontSize(12).text("Recebemos de:", 58, 184);
  doc.font("Times-Bold").fontSize(15).text(payment.booking.clientName, 58, 204, { width: 479 });
  doc.font("Times-Roman").fontSize(12).text("o valor de:", 58, 245);
  doc.roundedRect(58, 266, 479, 67, 10).fill("#f0f4ed");
  doc.fillColor("#193f32").font("Times-Bold").fontSize(24).text(money(payment.amount), 74, 286, { width: 447, align: "center" });

  doc.fillColor("#263a30").font("Times-Roman").fontSize(12).text("Referente ao pagamento de hospedagem no Rancho Grugel:", 58, 365, { width: 479 });
  doc.font("Times-Bold").fontSize(11).text("Período", 58, 401);
  doc.font("Times-Roman").text(dateLabel(payment.booking.startDate) + " a " + dateLabel(payment.booking.endDate) + " · " + payment.booking.totalDays + (payment.booking.totalDays === 1 ? " diária" : " diárias"), 58, 419, { width: 479 });
  doc.font("Times-Bold").text("Data do pagamento", 58, 456);
  doc.font("Times-Roman").text(dateLabel(payment.paidAt), 58, 474);
  doc.font("Times-Bold").text("Forma de recebimento", 58, 511);
  doc.font("Times-Roman").text(paymentMethodLabel(payment.method), 58, 529);
  if (payment.note) {
    doc.font("Times-Bold").text("Observação", 58, 566);
    doc.font("Times-Roman").text(payment.note, 58, 584, { width: 479 });
  }

  const issuedAt = parseDay(todayDate());
  doc.fillColor("#6c776f").font("Times-Roman").fontSize(10).text("Emitido em " + dateLabel(issuedAt), 58, 655, { width: 479, align: "center" });
  const signatureTop = 690;
  if (signature) doc.image(signature, 208, signatureTop, { fit: [180, 62], align: "center", valign: "center" });
  doc.moveTo(180, 759).lineTo(415, 759).strokeColor("#89948a").lineWidth(0.7).stroke();
  doc.fillColor("#263a30").font("Times-Bold").fontSize(11).text(receiver, 100, 767, { width: 395, align: "center" });
  doc.fillColor("#8a938b").font("Times-Roman").fontSize(9).text("Assinatura do responsável pelo recebimento", 100, 784, { width: 395, align: "center" });
  doc.end();
  return result;
}
