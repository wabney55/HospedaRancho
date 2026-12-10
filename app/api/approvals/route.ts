import { NextRequest, NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { getAvailabilityIssue } from "@/lib/availability";

export async function GET() {
  try {
    await requireUser();
    const bookings = await prisma.booking.findMany({
      where: { status: "PENDENTE_APROVACAO" },
      orderBy: { createdAt: "asc" },
      select: { id: true, clientName: true, clientPhone: true, startDate: true, endDate: true, totalDays: true, createdAt: true },
    });
    return NextResponse.json({ bookings });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireUser();
    const body = await request.json();
    if (typeof body.id !== "string" || !["CONFIRMADO", "REJEITADO"].includes(body.action)) {
      return badRequest("Solicitação inválida.");
    }
    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: body.id } });
    if (booking.status !== "PENDENTE_APROVACAO") return badRequest("A solicitação já foi analisada.", 409);
    if (body.action === "CONFIRMADO") {
      const issue = await getAvailabilityIssue(booking.startDate, booking.totalDays, booking.id);
      if (issue) return badRequest("As datas deixaram de estar disponíveis; atualize a lista antes de aprovar.", 409);
      await prisma.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.CONFIRMADO, rejectionReason: null } });
    } else {
      const reason = typeof body.reason === "string" ? body.reason.trim() : "";
      if (reason.length < 3 || reason.length > 500) return badRequest("Informe um motivo de rejeição (3 a 500 caracteres).");
      await prisma.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.REJEITADO, rejectionReason: reason } });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
