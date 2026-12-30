import { NextRequest, NextResponse } from "next/server";
import { BookingStatus, PaymentStatus, PaymentType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays, parseDay, todayDate } from "@/lib/dates";
import { getAvailabilityIssue, lockAvailability } from "@/lib/availability";
import { publicRequestSchema } from "@/lib/validation";
import { apiError, badRequest } from "@/lib/http";
import { createTrackingToken } from "@/lib/public-request-tracking";

export async function POST(request: NextRequest) {
  try {
    const parsed = publicRequestSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Confira o nome, telefone, data e quantidade de dias.");
    const data = parsed.data;
    const startDate = parseDay(data.startDate);
    if (startDate < parseDay(todayDate())) return badRequest("Escolha uma data de hoje em diante.");
    const endDate = addDays(startDate, data.totalDays);
    const result = await prisma.$transaction(async (tx) => {
      await lockAvailability(tx);
      const issue = await getAvailabilityIssue(startDate, data.totalDays, undefined, tx);
      if (issue) return { issue };
      const booking = await tx.booking.create({
        data: {
        clientName: data.clientName,
        clientPhone: data.clientPhone,
        startDate,
        endDate,
        totalDays: data.totalDays,
        totalValue: 0,
        dailyValue: 0,
        signalValue: 0,
        paymentType: PaymentType.SIGNAL_50_50,
        paymentStatus: PaymentStatus.PENDENTE,
        status: BookingStatus.PENDENTE_APROVACAO,
      },
        select: { id: true, clientName: true, startDate: true, endDate: true, status: true },
      });
      return { booking };
    });
    if (result.issue) {
      return badRequest(result.issue.kind === "blocked-day"
        ? "Há um dia da semana indisponível dentro do período escolhido."
        : "Esse período já está ocupado. Escolha outras datas.", 409);
    }
    return NextResponse.json({
      booking: result.booking,
      trackingToken: createTrackingToken(result.booking.id),
    }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
