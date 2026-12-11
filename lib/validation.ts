import { z } from "zod";

const money = z.coerce.number().finite().min(0).max(10000000).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.000001);
const optionalText = z.string().trim().max(250).optional().or(z.literal(""));
const dateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe uma data válida.").refine((value) => {
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Informe uma data válida.");
const paymentMethodSchema = z.enum(["PIX", "DINHEIRO", "CARTAO_CREDITO", "CARTAO_DEBITO", "TRANSFERENCIA", "OUTRO"]);

export const bookingSchema = z.object({
  clientName: z.string().trim().min(2).max(120),
  clientPhone: z.string().trim().min(8).max(30),
  clientRG: optionalText,
  clientCPF: optionalText,
  clientAddress: optionalText,
  clientCity: optionalText,
  clientState: optionalText,
  clientNeighborhood: optionalText,
  clientNumber: optionalText,
  startDate: dateText,
  totalDays: z.coerce.number().int().min(1).max(90),
  checkInTime: z.string().regex(/^\d{2}:\d{2}$/).default("14:00"),
  checkOutTime: z.string().regex(/^\d{2}:\d{2}$/).default("11:00"),
  totalValue: money.positive(),
  paymentType: z.enum(["SIGNAL_50_50", "FULL_100"]),
  signalValue: money.default(0),
  initialPaymentMethod: paymentMethodSchema.default("PIX"),
  signalPaymentDate: dateText.optional().or(z.literal("")),
  remainingPaymentDate: dateText.optional().or(z.literal("")),
  fullPaymentDate: dateText.optional().or(z.literal("")),
  cancellationDeadline: dateText.optional().or(z.literal("")),
}).superRefine((value, context) => {
  if (value.paymentType === "SIGNAL_50_50" && value.signalValue <= 0) {
    context.addIssue({ code: "custom", path: ["signalValue"], message: "Informe o valor do sinal." });
  }
  if (value.paymentType === "SIGNAL_50_50" && value.signalValue > value.totalValue) {
    context.addIssue({ code: "custom", path: ["signalValue"], message: "O sinal não pode ser maior que o valor total." });
  }
});

export const publicRequestSchema = z.object({
  clientName: z.string().trim().min(2).max(120),
  clientPhone: z.string().trim().min(8).max(30),
  startDate: dateText,
  totalDays: z.coerce.number().int().min(1).max(90),
});

export const paymentSchema = z.object({
  amount: z.coerce.number().finite().positive().max(10000000).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 0.000001),
  paidAt: dateText,
  method: paymentMethodSchema.default("PIX"),
  note: optionalText,
});

export const cancellationSchema = z.object({
  refundAmount: money,
  refundedAt: dateText.optional().or(z.literal("")),
});

export const receiptSignatureSchema = z.object({
  signatureData: z.union([
    z.string().max(500000).regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/),
    z.literal(""),
    z.null(),
  ]),
});

export const userCreateSchema = z.object({
  username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9_.-]+$/),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().optional().or(z.literal("")),
  password: z.string().min(8).max(128),
  role: z.enum(["ADMIN", "USER"]),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  password: z.string().min(8).max(128).optional().or(z.literal("")),
  role: z.enum(["ADMIN", "USER"]).optional(),
  isActive: z.boolean().optional(),
});

export const contractSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  nationality: z.string().trim().min(2).max(60),
  maritalStatus: z.string().trim().min(2).max(60),
  rg: z.string().trim().min(2).max(40),
  cpf: z.string().trim().min(2).max(30),
  address: z.string().trim().min(5).max(250),
  phone: z.string().trim().min(8).max(30),
});

export type BookingInput = z.infer<typeof bookingSchema>;
