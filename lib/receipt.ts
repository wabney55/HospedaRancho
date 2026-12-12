import { readFile } from "node:fs/promises";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import type { Booking } from "@prisma/client";
import { dateLabel, parseDay, todayDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { paymentMethodLabel } from "@/lib/payment-methods";
import type { LandlordConfiguration } from "@/lib/contract-settings";

type ReceiptPaymentLine = {
  amount: number;
  paidAt: Date;
  method: string;
};

type BookingReceipt = {
  booking: Booking;
  payments: ReceiptPaymentLine[];
};

function drawText(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  width: number,
  options: { font?: string; size?: number; color?: string; lineGap?: number; align?: "left" | "center" | "right" } = {},
) {
  const font = options.font || "Helvetica";
  const size = options.size || 10;
  const lineGap = options.lineGap ?? 2;
  doc.font(font).fontSize(size);
  const height = doc.heightOfString(text, { width, lineGap });
  doc.fillColor(options.color || "#26362f").text(text, x, y, { width, lineGap, align: options.align || "left" });
  return height;
}

export async function createBookingReceiptPdf(
  receipt: BookingReceipt,
  landlord: LandlordConfiguration | null,
  signatureData: string | null,
) {
  const doc = new PDFDocument({ size: "A4", margins: { top: 0, bottom: 0, left: 0, right: 0 } });
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const forest = "#214b3d";
  const deepForest = "#18392f";
  const ink = "#26362f";
  const muted = "#77827b";
  const line = "#e5e8df";
  const gold = "#d8b779";
  const pale = "#f4f6f1";
  const margin = 50;
  const contentWidth = doc.page.width - margin * 2;
  const totalAmount = receipt.payments.reduce((sum, payment) => sum + payment.amount, 0);
  const booking = receipt.booking;
  const logo = await readFile(join(process.cwd(), "public", "rancho-logo.png"));
  const receiver = landlord?.name || "Rancho Grugel";
  const signatureMatch = signatureData?.match(/^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/);
  const signature = signatureMatch ? Buffer.from(signatureMatch[1], "base64") : null;

  doc.image(logo, margin, 38, { fit: [52, 52] });
  drawText(doc, "Rancho Grugel", margin + 65, 43, 250, { font: "Helvetica-Bold", size: 14, color: deepForest, lineGap: 0 });
  drawText(doc, "Indiavaí - Mato Grosso", margin + 65, 63, 250, { size: 9, color: muted, lineGap: 0 });
  drawText(doc, "RECIBO", margin + contentWidth - 180, 43, 180, { font: "Helvetica-Bold", size: 14, color: forest, align: "right", lineGap: 0 });
  drawText(doc, "Comprovante de pagamento", margin + contentWidth - 220, 63, 220, { size: 8.5, color: muted, align: "right", lineGap: 0 });
  drawText(doc, "Nº " + booking.id.slice(-8).toUpperCase(), margin + contentWidth - 220, 78, 220, { size: 8, color: muted, align: "right", lineGap: 0 });
  doc.moveTo(margin, 108).lineTo(margin + contentWidth, 108).lineWidth(0.8).strokeColor(line).stroke();
  doc.moveTo(margin, 108).lineTo(margin + 64, 108).lineWidth(2).strokeColor(gold).stroke();

  let y = 130;
  drawText(doc, "RECEBEMOS DE", margin, y, contentWidth, { font: "Helvetica-Bold", size: 8, color: muted, lineGap: 0 });
  y += 14;
  y += drawText(doc, booking.clientName, margin, y, contentWidth, { font: "Helvetica-Bold", size: 15, color: ink, lineGap: 2 });
  y += 17;

  doc.roundedRect(margin, y, contentWidth, 70, 9).fillAndStroke(pale, line);
  doc.roundedRect(margin, y, 4, 70, 2).fill(gold);
  drawText(doc, "A QUANTIA DE", margin + 16, y + 12, contentWidth - 32, { font: "Helvetica-Bold", size: 8, color: muted, lineGap: 0 });
  drawText(doc, money(totalAmount), margin + 16, y + 27, contentWidth - 32, { font: "Helvetica-Bold", size: 18, color: deepForest, lineGap: 0 });
  drawText(doc, "Total de " + receipt.payments.length + " pagamento" + (receipt.payments.length === 1 ? " recebido" : "s recebidos"), margin + 16, y + 51, contentWidth - 32, { size: 8, color: muted, lineGap: 0 });
  y += 94;

  const lodgingY = y;
  const dayLabel = booking.totalDays === 1 ? "1 diária" : booking.totalDays + " diárias";
  const period = dateLabel(booking.startDate, { day: "2-digit", month: "short", year: "numeric" }) +
    " a " + dateLabel(booking.endDate, { day: "2-digit", month: "short", year: "numeric" });
  doc.roundedRect(margin, lodgingY, contentWidth, 68, 8).fillAndStroke("#fffefa", line);
  drawText(doc, "REFERENTE À", margin + 14, lodgingY + 10, contentWidth - 28, { font: "Helvetica-Bold", size: 8, color: muted, lineGap: 0 });
  drawText(doc, "Hospedagem no Rancho Grugel", margin + 14, lodgingY + 25, contentWidth - 155, { font: "Helvetica-Bold", size: 10.5, color: ink, lineGap: 0 });
  drawText(doc, "Período: " + period, margin + 14, lodgingY + 43, contentWidth - 145, { size: 8.5, color: muted, lineGap: 1 });
  doc.roundedRect(margin + contentWidth - 119, lodgingY + 27, 105, 25, 12).fill("#edf2eb");
  drawText(doc, dayLabel, margin + contentWidth - 119, lodgingY + 34, 105, { font: "Helvetica-Bold", size: 8.5, color: forest, align: "center", lineGap: 0 });
  y = lodgingY + 84;

  drawText(doc, "PAGAMENTOS QUE COMPÕEM O TOTAL", margin, y, contentWidth, { font: "Helvetica-Bold", size: 8, color: muted, lineGap: 0 });
  y += 14;
  const visiblePayments = receipt.payments.slice(0, 12);
  for (const payment of visiblePayments) {
    const details = dateLabel(payment.paidAt, { day: "2-digit", month: "2-digit", year: "numeric" }) + " · " + paymentMethodLabel(payment.method);
    drawText(doc, details, margin + 2, y, contentWidth - 118, { size: 8.5, color: ink, lineGap: 0 });
    drawText(doc, money(payment.amount), margin + contentWidth - 110, y, 110, { font: "Helvetica-Bold", size: 8.5, color: ink, align: "right", lineGap: 0 });
    doc.moveTo(margin, y + 14).lineTo(margin + contentWidth, y + 14).lineWidth(0.4).strokeColor(line).stroke();
    y += 18;
  }
  if (receipt.payments.length > visiblePayments.length) {
    drawText(doc, "+ " + (receipt.payments.length - visiblePayments.length) + " pagamentos adicionais incluídos no total.", margin + 2, y, contentWidth - 4, { size: 8, color: muted, lineGap: 0 });
    y += 14;
  }
  y += 10;

  const confirmation = "Confirmamos o recebimento do valor total acima, correspondente às parcelas listadas neste recibo.";
  y += drawText(doc, confirmation, margin, y, contentWidth, { size: 8.5, color: muted, lineGap: 2 });

  const signatureY = Math.max(560, y + 34);
  if (signature) doc.image(signature, doc.page.width / 2 - 83, signatureY, { fit: [166, 48], align: "center", valign: "center" });
  doc.moveTo(doc.page.width / 2 - 105, signatureY + 55).lineTo(doc.page.width / 2 + 105, signatureY + 55).lineWidth(0.7).strokeColor("#9aa49b").stroke();
  drawText(doc, receiver, doc.page.width / 2 - 190, signatureY + 63, 380, { font: "Helvetica-Bold", size: 9.5, color: ink, align: "center", lineGap: 0 });
  drawText(doc, "Responsável pelo recebimento", doc.page.width / 2 - 190, signatureY + 78, 380, { size: 7.5, color: muted, align: "center", lineGap: 0 });

  doc.moveTo(margin, 782).lineTo(margin + contentWidth, 782).lineWidth(0.7).strokeColor(line).stroke();
  const issuedAt = parseDay(todayDate());
  drawText(doc, "Emitido em " + dateLabel(issuedAt), margin, 794, contentWidth / 2, { size: 7.5, color: muted, lineGap: 0 });
  drawText(doc, "Rancho Grugel · Indiavaí-MT", margin + contentWidth / 2, 794, contentWidth / 2, { size: 7.5, color: muted, align: "right", lineGap: 0 });

  doc.end();
  return result;
}

