"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Plus, ArrowUpRight } from "lucide-react";
import { EmptyState, LoadingBlock, Notice, PageHeading, StatusPill } from "@/components/ui";
import { money, shortDate } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";

type BookingRow = {
  id: string; clientName: string; clientPhone: string; startDate: string; endDate: string;
  totalDays: number; status: string; paymentStatus: string; totalValue?: number; totalPaid?: number; balance?: number;
  refundAmount?: number; cashRetained?: number;
};

export function BookingList({ role, archiveBeforeDate }: { role: string; archiveBeforeDate: string }) {
  const [month, setMonth] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [search, setSearch] = useState("");
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showArchivedPaid, setShowArchivedPaid] = useState(false);
  const isAdmin = role !== "USER";
  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams();
    if (month) params.set("month", month);
    if (status) params.set("status", status);
    if (paymentStatus) params.set("paymentStatus", paymentStatus);
    if (search.trim()) params.set("q", search.trim());
    setLoading(true);
    fetch("/api/bookings?" + params.toString())
      .then((res) => res.json())
      .then((data) => { if (alive) { setBookings(data.bookings || []); setError(data.error || ""); } })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [month, status, paymentStatus, search]);
  const archivedPaid = bookings.filter((booking) =>
    booking.paymentStatus === "PAGO_TOTAL" &&
    ["CONFIRMADO", "CONCLUIDO"].includes(booking.status) &&
    String(booking.endDate).slice(0, 10) <= archiveBeforeDate,
  );
  const visibleBookings = showArchivedPaid
    ? bookings
    : bookings.filter((booking) => !archivedPaid.some((archived) => archived.id === booking.id));
  return (
    <>
      <PageHeading eyebrow="Reservas" title="Agendamentos" description="Consulte e organize as hospedagens do Rancho." action={<Link className="button button-primary" href="/agendamentos/novo"><Plus size={15} /> Novo agendamento</Link>} />
      <div className="card card-pad">
        <div className="toolbar">
          <div className="search-field"><Search size={14} /><input className="field" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar pelo nome" /></div>
          <input aria-label="Filtrar por mês" className="field" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          <select aria-label="Status da reserva" className="select-field" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos os status</option><option value="PENDENTE_APROVACAO">Aguardando aprovação</option><option value="CONFIRMADO">Confirmado</option><option value="CANCELADO">Cancelado</option><option value="CONCLUIDO">Concluído</option>
          </select>
          <select aria-label="Status do pagamento" className="select-field" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
            <option value="">Todos os pagamentos</option><option value="PENDENTE">Pendente</option><option value="SINAL_PAGO">Sinal pago</option><option value="PAGO_PARCIAL">Parcial</option><option value="PAGO_TOTAL">Pago</option>
          </select>
          {archivedPaid.length ? <button type="button" className="button button-secondary button-small" aria-expanded={showArchivedPaid} onClick={() => setShowArchivedPaid((visible) => !visible)}>{showArchivedPaid ? "Ocultar" : "Mostrar"} encerradas pagas ({archivedPaid.length})</button> : null}
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
        {!loading && archivedPaid.length && !showArchivedPaid ? <p className="field-hint">Hospedagens totalmente pagas e encerradas há pelo menos 2 dias ficam ocultas aqui. O histórico continua salvo e pode ser reaberto pelo botão acima.</p> : null}
        {loading ? <LoadingBlock label="Buscando agendamentos..." /> : visibleBookings.length ? <div className="booking-cards">
          {visibleBookings.map((booking) => (
            <article className="card booking-card" key={booking.id}>
              <div className="booking-date-chip"><strong>{new Date(booking.startDate).getUTCDate()}</strong><span>{new Intl.DateTimeFormat("pt-BR",{timeZone:"UTC",month:"short"}).format(new Date(booking.startDate)).replace(".","")}</span></div>
              <div className="booking-primary">
                <strong>{booking.clientName}</strong>
                <div className="booking-sub">{shortDate(booking.startDate)} – {shortDate(booking.endDate)} · {booking.totalDays} {booking.totalDays === 1 ? "diária" : "diárias"} · <a aria-label={"Abrir WhatsApp com " + booking.clientName} href={whatsappLink(booking.clientPhone)} target="_blank" rel="noopener noreferrer">{booking.clientPhone}</a></div>
                <div className="booking-statuses"><StatusPill status={booking.status} /><StatusPill status={booking.paymentStatus} /></div>
              </div>
              {isAdmin ? <div className="booking-finance"><strong>{booking.status === "CANCELADO" ? money(booking.cashRetained || 0) : money(booking.totalValue || 0)}</strong><span>{booking.status === "CANCELADO" ? money(booking.refundAmount || 0) + " devolvido" : money(booking.balance || 0) + " em aberto"}</span></div> : null}
              <div className="booking-actions"><Link aria-label={"Ver " + booking.clientName} className="button button-secondary button-small" href={"/agendamentos/" + booking.id}><ArrowUpRight size={14} /> Ver</Link></div>
            </article>
          ))}
        </div> : archivedPaid.length ? <EmptyState title="Nenhum agendamento ativo na busca" detail="As hospedagens pagas e encerradas continuam disponíveis no histórico acima." /> : <EmptyState title="Nenhum agendamento encontrado" detail="Ajuste os filtros ou crie uma nova hospedagem para começar." />}
      </div>
    </>
  );
}
