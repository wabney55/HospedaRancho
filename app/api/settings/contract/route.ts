import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { getLandlordConfiguration, emptyLandlordConfiguration } from "@/lib/contract-settings";
import { contractSettingsSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireManager();
    const settings = await getLandlordConfiguration();
    return NextResponse.json({ settings: settings || emptyLandlordConfiguration });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireManager();
    const parsed = contractSettingsSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("Preencha todos os dados do locador para salvar.");
    const settings = await prisma.contractSettings.upsert({
      where: { id: "default" },
      create: { id: "default", ...parsed.data },
      update: parsed.data,
    });
    return NextResponse.json({
      settings: {
        name: settings.name,
        nationality: settings.nationality,
        maritalStatus: settings.maritalStatus,
        rg: settings.rg,
        cpf: settings.cpf,
        address: settings.address,
        phone: settings.phone,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}
