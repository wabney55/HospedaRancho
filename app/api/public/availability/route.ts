import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { addDays, parseDay, todayDate } from "@/lib/dates";
import { getAvailabilityIssue } from "@/lib/availability";
import { apiError } from "@/lib/http";

export async function GET(request: NextRequest) {
  const monthText = request.nextUrl.searchParams.get("month");
  if (monthText) {
    const match = monthText.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    if (!match) return NextResponse.json({ error: "Informe um mês válido." }, { status: 400 });
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    const monthStart = new Date(Date.UTC(year, monthIndex, 1));
    const monthEnd = new Date(Date.UTC(year, monthIndex + 1, 1));
    const today = parseDay(todayDate());
    const currentMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const latestMonthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 12, 1));
    if (monthStart < currentMonthStart || monthStart > latestMonthStart) {
      return NextResponse.json({ error: "O calendário mostra o mês atual e os próximos 12 meses." }, { status: 400 });
    }
    try {
      const [bookings, blockedDays] = await Promise.all([
        prisma.booking.findMany({
          where: {
            status: { in: ["CONFIRMADO", "PENDENTE_APROVACAO"] },
            startDate: { lt: monthEnd },
            endDate: { gt: monthStart },
          },
          select: { startDate: true, endDate: true },
        }),
        prisma.blockedDay.findMany({ where: { isBlocked: true }, select: { dayOfWeek: true } }),
      ]);
      const busyDates = new Set<string>();
      for (const booking of bookings) {
        const day = new Date(Math.max(booking.startDate.getTime(), monthStart.getTime()));
        const end = new Date(Math.min(booking.endDate.getTime(), monthEnd.getTime()));
        while (day < end) {
          busyDates.add(day.toISOString().slice(0, 10));
          day.setUTCDate(day.getUTCDate() + 1);
        }
      }
      const blockedWeekdays = new Set(blockedDays.map((item) => item.dayOfWeek));
      const blockedDates: string[] = [];
      for (let day = new Date(monthStart); day < monthEnd; day.setUTCDate(day.getUTCDate() + 1)) {
        if (blockedWeekdays.has(day.getUTCDay())) blockedDates.push(day.toISOString().slice(0, 10));
      }
      return NextResponse.json({ busyDates: Array.from(busyDates), blockedDates });
    } catch (error) {
      return apiError(error);
    }
  }

  const startText = request.nextUrl.searchParams.get("start") || "";
  const days = Number(request.nextUrl.searchParams.get("days"));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startText) || !Number.isInteger(days) || days < 1 || days > 90) {
    return NextResponse.json({ available: false, error: "Informe uma data e quantidade de dias válidas." }, { status: 400 });
  }
  try {
    const start = parseDay(startText);
    if (start < parseDay(todayDate())) {
      return NextResponse.json({ available: false, reason: "past" });
    }
    const issue = await getAvailabilityIssue(start, days);
    return NextResponse.json({
      available: !issue,
      endDate: addDays(start, days).toISOString().slice(0, 10),
      reason: issue?.kind ?? null,
    });
  } catch (error) {
    return apiError(error);
  }
}
