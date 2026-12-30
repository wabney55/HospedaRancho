import { NextRequest, NextResponse } from "next/server";
import { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { getAvailabilityIssue, lockAvailability } from "@/lib/availability";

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
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (body.action === "REJEITADO" && (reason.length < 3 || reason.length > 500)) {
      return badRequest("Informe um motivo de rejeição (3 a 500 caracteres).");
    }
    const result = await prisma.$transaction(async (tx) => {
      await lockAvailability(tx);
      const booking = await tx.booking.findUniqueOrThrow({ where: { id: body.id } });
      if (booking.status !== "PENDENTE_APROVACAO") return { conflict: true as const };
      if (body.action === "CONFIRMADO") {
        const issue = await getAvailabilityIssue(booking.startDate, booking.totalDays, booking.id, tx);
        if (issue) return { issue };
        await tx.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.CONFIRMADO, rejectionReason: null } });
      } else {
        await tx.booking.update({ where: { id: booking.id }, data: { status: BookingStatus.REJEITADO, rejectionReason: reason } });
      }
      return { ok: true as const };
    });
    if ("conflict" in result) return badRequest("A solicitação já foi analisada.", 409);
    if ("issue" in result) return badRequest("As datas deixaram de estar disponíveis; atualize a lista antes de aprovar.", 409);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
