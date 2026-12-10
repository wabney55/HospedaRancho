export function parseDay(value: string): Date {
  const date = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("INVALID_DATE");
  }
  return date;
}

export function addDays(date: Date, count: number): Date {
  const value = new Date(date);
  value.setUTCDate(value.getUTCDate() + count);
  return value;
}

export function dateLabel(value: Date | string, options?: Intl.DateTimeFormatOptions): string {
  const date = typeof value === "string" ? parseDay(value.slice(0, 10)) : value;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "long",
    year: "numeric",
    ...options,
  }).format(date);
}

export function paymentStatus(totalValue: number, totalPaid: number, signalValue: number) {
  if (totalValue > 0 && totalPaid >= totalValue - 0.005) return "PAGO_TOTAL" as const;
  if (totalPaid <= 0) return "PENDENTE" as const;
  if (signalValue > 0 && totalPaid >= signalValue - 0.005) return "SINAL_PAGO" as const;
  return "PAGO_PARCIAL" as const;
}

export function monthRange(month?: string) {
  const match = month?.match(/^(\d{4})-(\d{2})$/);
  if (!match) {
    month = currentMonth();
  }
  const resolved = month?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!resolved) return monthRange(undefined);
  const year = Number(resolved[1]);
  const monthIndex = Number(resolved[2]) - 1;
  return {
    start: new Date(Date.UTC(year, monthIndex, 1)),
    end: new Date(Date.UTC(year, monthIndex + 1, 1)),
  };
}

export function currentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Cuiaba", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value || "2000";
  const month = parts.find((part) => part.type === "month")?.value || "01";
  return year + "-" + month;
}

export function todayDate() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Cuiaba", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value || "2000";
  const month = parts.find((part) => part.type === "month")?.value || "01";
  const day = parts.find((part) => part.type === "day")?.value || "01";
  return year + "-" + month + "-" + day;
}
