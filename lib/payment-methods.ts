export const paymentMethods = [
  { value: "PIX", label: "Pix" },
  { value: "DINHEIRO", label: "Dinheiro" },
  { value: "CARTAO_CREDITO", label: "Cartão de crédito" },
  { value: "CARTAO_DEBITO", label: "Cartão de débito" },
  { value: "TRANSFERENCIA", label: "Transferência" },
  { value: "OUTRO", label: "Outro" },
] as const;

export type PaymentMethodValue = (typeof paymentMethods)[number]["value"];

export function paymentMethodLabel(value: string) {
  return paymentMethods.find((method) => method.value === value)?.label || value;
}
