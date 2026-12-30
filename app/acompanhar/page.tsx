import type { Metadata } from "next";
import { CalendarCheck, Trees } from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { shortDate } from "@/lib/format";
import { verifyTrackingToken } from "@/lib/public-request-tracking";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Acompanhar solicitação | Rancho Grugel",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type PageProps = {
  searchParams: Promise<{ id?: string | string[]; token?: string | string[] }>;
};

const statusLabels: Record<string, string> = {
  PENDENTE_APROVACAO: "Aguardando análise da equipe",
  CONFIRMADO: "Hospedagem confirmada",
  REJEITADO: "Solicitação não aprovada",
  CANCELADO: "Hospedagem cancelada",
  CONCLUIDO: "Hospedagem concluída",
};

export default async function TrackRequestPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const id = typeof params.id === "string" ? params.id : "";
  const token = typeof params.token === "string" ? params.token : "";
  let booking = null;

  try {
    if (id && token && verifyTrackingToken(id, token)) {
      booking = await prisma.booking.findUnique({
        where: { id },
        select: { startDate: true, endDate: true, totalDays: true, status: true },
      });
    }
  } catch {
    booking = null;
  }

  return (
    <main className="public-page">
      <div className="public-wrap">
        <section className="card public-card">
          <div className="public-brand"><div className="brand-icon"><Trees size={21} /></div><div><strong>Rancho Grugel</strong><span>Rancho Veraneio Pousada · Indiavaí-MT</span></div></div>
          <div className="brand-icon" style={{ marginBottom: 18 }}><CalendarCheck size={21} /></div>
          <div className="eyebrow">Acompanhar solicitação</div>
          {booking ? <>
            <h1>{statusLabels[booking.status] || "Status atualizado"}</h1>
            <p>Período solicitado: {shortDate(booking.startDate)} a {shortDate(booking.endDate)} ({booking.totalDays} {booking.totalDays === 1 ? "diária" : "diárias"}).</p>
            {booking.status === "PENDENTE_APROVACAO" ? <div className="notice notice-info">Este pedido ainda não confirma a hospedagem. A equipe entrará em contato pelo telefone informado.</div> : null}
            {booking.status === "CONFIRMADO" ? <div className="notice notice-success">Sua hospedagem está confirmada. Para combinar pagamentos ou tirar dúvidas, fale com a equipe do Rancho.</div> : null}
            {booking.status === "REJEITADO" || booking.status === "CANCELADO" ? <div className="notice notice-info">Para mais informações, fale com a equipe do Rancho pelo telefone usado no pedido.</div> : null}
          </> : <>
            <h1>Link inválido ou indisponível</h1>
            <p>Confira se abriu o link completo que recebeu ao enviar a solicitação.</p>
          </>}
          <Link className="button button-secondary" href="/agendar">Fazer uma nova solicitação</Link>
        </section>
        <div className="public-footer">Um lugar para descansar, perto do Rio Jaurú.</div>
      </div>
    </main>
  );
}
