import { NextRequest, NextResponse } from "next/server";
import { addDays, parseDay } from "@/lib/dates";
import { getAvailabilityIssue } from "@/lib/availability";
import { apiError } from "@/lib/http";
import { requireUser } from "@/lib/permissions";

export async function GET(request: NextRequest) {
  try {
    await requireUser();
    const search = request.nextUrl.searchParams;
    const startText = search.get("start") || "";
    const days = Number(search.get("days"));
    const excludeId = search.get("excludeId") || undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startText) || !Number.isInteger(days) || days < 1 || days > 90) {
      return NextResponse.json({ available: false, error: "Informe uma data e quantidade de diárias válidas." }, { status: 400 });
    }
    const start = parseDay(startText);
    const issue = await getAvailabilityIssue(start, days, excludeId);
    return NextResponse.json({
      available: !issue,
      reason: issue?.kind ?? null,
      conflictDate: issue?.date?.toISOString().slice(0, 10) ?? null,
      endDate: addDays(start, days).toISOString().slice(0, 10),
    });
  } catch (error) {
    return apiError(error);
  }
}
