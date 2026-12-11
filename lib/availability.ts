import { prisma } from "@/lib/db";
import { addDays } from "@/lib/dates";

export async function getAvailabilityIssue(start: Date, days: number, excludeId?: string) {
  const end = addDays(start, days);
  const blocks = await prisma.blockedDay.findMany({ where: { isBlocked: true } });
  const blocked = new Set(blocks.map((item) => item.dayOfWeek));
  for (let i = 0; i < days; i++) {
    const occupiedDay = addDays(start, i);
    if (blocked.has(occupiedDay.getUTCDay())) {
      return { kind: "blocked-day" as const, date: occupiedDay };
    }
  }

  const conflict = await prisma.booking.findFirst({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      status: { in: ["CONFIRMADO", "PENDENTE_APROVACAO"] },
      startDate: { lt: end },
      endDate: { gt: start },
    },
    select: { id: true, startDate: true },
  });
  if (conflict) {
    const conflictDate = new Date(Math.max(start.getTime(), conflict.startDate.getTime()));
    return { kind: "occupied" as const, date: conflictDate };
  }
  return null;
}
