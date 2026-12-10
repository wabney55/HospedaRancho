import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

export function apiError(error: unknown) {
  if (error instanceof Error && error.message === "INVALID_DATE") {
    return NextResponse.json({ error: "Informe uma data válida." }, { status: 400 });
  }
  if (error instanceof Error && error.message === "UNAUTHENTICATED") {
    return NextResponse.json({ error: "Entre na sua conta para continuar." }, { status: 401 });
  }
  if (error instanceof Error && error.message === "FORBIDDEN") {
    return NextResponse.json({ error: "Você não tem permissão para esta ação." }, { status: 403 });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
    return NextResponse.json({ error: "Registro não encontrado." }, { status: 404 });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return NextResponse.json({ error: "Já existe um usuário com este nome de usuário ou e-mail." }, { status: 409 });
  }
  console.error(error);
  return NextResponse.json({ error: "Não foi possível concluir a solicitação." }, { status: 500 });
}

export function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
