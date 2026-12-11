import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/permissions";
import { apiError, badRequest } from "@/lib/http";
import { receiptSignatureSchema } from "@/lib/validation";

export async function GET() {
  try {
    await requireManager();
    const settings = await prisma.receiptSettings.findUnique({ where: { id: "default" } });
    return NextResponse.json({ signatureData: settings?.signatureData ?? null });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireManager();
    const parsed = receiptSignatureSchema.safeParse(await request.json());
    if (!parsed.success) return badRequest("A assinatura precisa ser uma imagem PNG válida e ter menos de 500 KB.");
    const signatureData = parsed.data.signatureData || null;
    if (signatureData) {
      const encoded = signatureData.slice("data:image/png;base64,".length);
      const image = Buffer.from(encoded, "base64");
      const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
      if (image.length < pngHeader.length || !image.subarray(0, pngHeader.length).equals(pngHeader)) {
        return badRequest("O arquivo da assinatura não é um PNG válido.");
      }
    }
    const settings = await prisma.receiptSettings.upsert({
      where: { id: "default" },
      create: { id: "default", signatureData },
      update: { signatureData },
    });
    return NextResponse.json({ signatureData: settings.signatureData });
  } catch (error) {
    return apiError(error);
  }
}
