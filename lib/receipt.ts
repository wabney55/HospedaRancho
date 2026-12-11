import { readFile } from "node:fs/promises";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import type { Payment, Booking } from "@prisma/client";
import { dateLabel, parseDay, todayDate } from "@/lib/dates";
import { money } from "@/lib/format";
import { paymentMethodLabel } from "@/lib/payment-methods";
import type { LandlordConfiguration } from "@/lib/contract-settings";

type ReceiptPayment = Payment & { booking: Booking };

const numberUnits = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"];
const numberTeens = ["dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const numberTens = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const numberHundreds = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function underOneThousand(value: number): string {
  if (value < 10) return numberUnits[value];
  if (value < 20) return numberTeens[value - 10];
  if (value < 100) {
    const remainder = value % 10;
    return numberTens[Math.floor(value / 10)] + (remainder ? " e " + numberUnits[remainder] : "");
  }
  if (value === 100) return "cem";
  const remainder = value % 100;
  return numberHundreds[Math.floor(value / 100)] + (remainder ? " e " + underOneThousand(remainder) : "");
}

function integerInWords(value: number) {
  if (value === 0) return "zero";
  const groupNames = [
    { one: "mil", many: "mil" },
    { one: "milhão", many: "milhões" },
    { one: "bilhão", many: "bilhões" },
    { one: "trilhão", many: "trilhões" },
  ];
  const groups: Array<{ amount: number; index: number }> = [];
  let remaining = value;
  let index = 0;
  while (remaining > 0) {
    const amount = remaining % 1000;
    if (amount) groups.push({ amount, index });
    remaining = Math.floor(remaining / 1000);
    index += 1;
  }

  const phrases = groups.map(({ amount, index: groupIndex }) => {
    if (groupIndex === 0) return underOneThousand(amount);
    if (groupIndex === 1) return (amount === 1 ? "" : underOneThousand(amount) + " ") + "mil";
    const names = groupNames[groupIndex - 1] || { one: "", many: "" };
    return underOneThousand(amount) + " " + (amount === 1 ? names.one : names.many);
  });
  phrases.reverse();
  const lastGroup = groups[0].amount;
  if (phrases.length === 1) return phrases[0];
  const separator = lastGroup < 100 || lastGroup % 100 === 0 ? " e " : " ";
  return phrases.slice(0, -1).join(", ") + separator + phrases[phrases.length - 1];
}

export function amountInWords(value: number | string | { toString(): string }) {
  const centsTotal = Math.max(0, Math.round(Number(value.toString()) * 100));
  const whole = Math.floor(centsTotal / 100);
  const cents = centsTotal % 100;
  const exactMillions = whole >= 1_000_000 && whole % 1_000_000 === 0;
  const realText = whole === 0 && cents > 0
    ? ""
    : integerInWords(whole) + (exactMillions ? " de " : " ") + (whole === 1 ? "real" : "reais");
  const centText = cents ? integerInWords(cents) + (cents === 1 ? " centavo" : " centavos") : "";
  if (!realText) return centText;
  return realText + (centText ? " e " + centText : "");
}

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

export async function createPaymentReceiptPdf(
  payment: ReceiptPayment,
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
  const logo = await readFile(join(process.cwd(), "public", "rancho-logo.png"));
  const receiver = landlord?.name || "Rancho Grugel";
  const signatureMatch = signatureData?.match(/^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/);
  const signature = signatureMatch ? Buffer.from(signatureMatch[1], "base64") : null;

  doc.image(logo, margin, 38, { fit: [52, 52] });
  drawText(doc, "Rancho Grugel", margin + 65, 43, 250, { font: "Helvetica-Bold", size: 14, color: deepForest, lineGap: 0 });
  drawText(doc, "Rancho Veraneio Pousada", margin + 65, 62, 250, { size: 9, color: muted, lineGap: 0 });
  drawText(doc, "Indiavaí - Mato Grosso", margin + 65, 76, 250, { size: 9, color: muted, lineGap: 0 });
  drawText(doc, "RECIBO", margin + contentWidth - 180, 43, 180, { font: "Helvetica-Bold", size: 14, color: forest, align: "right", lineGap: 0 });
  drawText(doc, "Comprovante de pagamento", margin + contentWidth - 220, 63, 220, { size: 8.5, color: muted, align: "right", lineGap: 0 });
  drawText(doc, "Nº " + payment.id.slice(-8).toUpperCase(), margin + contentWidth - 220, 78, 220, { size: 8, color: muted, align: "right", lineGap: 0 });
  doc.moveTo(margin, 108).lineTo(margin + contentWidth, 108).lineWidth(0.8).strokeColor(line).stroke();
  doc.moveTo(margin, 108).lineTo(margin + 64, 108).lineWidth(2).strokeColor(gold).stroke();

  let y = 130;
  drawText(doc, "RECEBEMOS DE", margin, y, contentWidth, { font: "Helvetica-Bold", size: 8, color: muted, lineGap: 0 });
  y += 14;
  y += drawText(doc, payment.booking.clientName, margin, y, contentWidth, { font: "Helvetica-Bold", size: 15, color: ink, lineGap: 2 });
  y += 17;

  doc.roundedRect(margin, y, contentWidth, 62, 9).fillAndStroke(pale, line);
  doc.roundedRect(margin, y, 4, 62, 2).fill(gold);
  drawText(doc, "VALOR RECEBIDO", margin + 16, y + 12, contentWidth - 32, { font: "Helvetica-Bold", size: 8, color: muted, lineGap: 0 });
  drawText(doc, money(payment.amount), margin + 16, y + 27, contentWidth - 32, { font: "Helvetica-Bold", size: 18, color: deepForest, lineGap: 0 });
  y += 72;
  const words = "Por extenso: " + amountInWords(payment.amount) + ".";
  y += drawText(doc, words, margin + 1, y, contentWidth - 2, { size: 9.5, color: ink, lineGap: 3 });
  y += 19;

  const lodgingY = y;
  const dayLabel = payment.booking.totalDays === 1 ? "1 diária" : payment.booking.totalDays + " diárias";
  const period = dateLabel(payment.booking.startDate, { day: "2-digit", month: "short", year: "numeric" }) +
    " a " + dateLabel(payment.booking.endDate, { day: "2-digit", month: "short", year: "numeric" });
  doc.roundedRect(margin, lodgingY, contentWidth, 68, 8).fillAndStroke("#fffefa", line);
  drawText(doc, "REFERENTE À", margin + 14, lodgingY + 10, contentWidth - 28, { font: "Helvetica-Bold", size: 8, color: muted, lineGap: 0 });
  drawText(doc, "Hospedagem no Rancho Grugel", margin + 14, lodgingY + 25, contentWidth - 155, { font: "Helvetica-Bold", size: 10.5, color: ink, lineGap: 0 });
  drawText(doc, "Período: " + period, margin + 14, lodgingY + 43, contentWidth - 145, { size: 8.5, color: muted, lineGap: 1 });
  doc.roundedRect(margin + contentWidth - 119, lodgingY + 27, 105, 25, 12).fill("#edf2eb");
  drawText(doc, dayLabel, margin + contentWidth - 119, lodgingY + 34, 105, { font: "Helvetica-Bold", size: 8.5, color: forest, align: "center", lineGap: 0 });
  y = lodgingY + 84;

  const gap = 12;
  const halfWidth = (contentWidth - gap) / 2;
  const boxY = y;
  for (const [x, label, value] of [
    [margin, "DATA DO PAGAMENTO", dateLabel(payment.paidAt, { day: "2-digit", month: "long", year: "numeric" })],
    [margin + halfWidth + gap, "FORMA DE PAGAMENTO", paymentMethodLabel(payment.method)],
  ] as Array<[number, string, string]>) {
    doc.roundedRect(x, boxY, halfWidth, 58, 8).fillAndStroke("#fbfcf9", line);
    drawText(doc, label, x + 13, boxY + 11, halfWidth - 26, { font: "Helvetica-Bold", size: 7.5, color: muted, lineGap: 0 });
    drawText(doc, value, x + 13, boxY + 27, halfWidth - 26, { font: "Helvetica-Bold", size: 9.5, color: ink, lineGap: 1 });
  }
  y = boxY + 76;

  if (payment.note?.trim()) {
    drawText(doc, "OBSERVAÇÃO", margin, y, contentWidth, { font: "Helvetica-Bold", size: 7.5, color: muted, lineGap: 0 });
    y += 13;
    y += drawText(doc, payment.note.trim(), margin, y, contentWidth, { size: 9, color: ink, lineGap: 2 });
    y += 13;
  }

  const confirmation = "Confirmamos o recebimento do valor acima referente à hospedagem descrita neste recibo.";
  y += drawText(doc, confirmation, margin, y, contentWidth, { size: 8.5, color: muted, lineGap: 2 });

  const signatureY = Math.max(575, y + 34);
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
