import { NextRequest, NextResponse } from "next/server";
import { addDays, parseDay, todayDate } from "@/lib/dates";
import { getAvailabilityIssue } from "@/lib/availability";
import { apiError } from "@/lib/http";

export async function GET(request: NextRequest) {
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
