"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, CircleDollarSign, Clock3, ClipboardList, Plus, ReceiptText, ShieldCheck, Wallet } from "lucide-react";
import { EmptyState, LoadingBlock, PageHeading, StatusPill } from "@/components/ui";
import { money, shortDate } from "@/lib/format";
import { currentMonth } from "@/lib/dates";

type DashboardData = {
  monthCount: number;
  pendingCount: number;
  nextBooking: null | { id: string; clientName: string; startDate: string; endDate: string };
  unpaid: Array<{ id: string; clientName: string; startDate: string; paymentStatus: string }>;
  pastDueBookings: Array<{ id: string; clientName: string; startDate: string; endDate: string; paymentStatus: string }>;
  financial?: {
    totalReceived: number;
    totalRefunded: number;
    cashBalance: number;
    totalToReceive: number;
    debtors: Array<{ id: string; clientName: string; startDate: string; totalValue: number; totalPaid: number; balance: number; paymentStatus: string }>;
  };
};

export function Dashboard({ role }: { role: string }) {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN";
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch("/api/dashboard?month=" + month)
      .then((res) => res.json())
      .then((value) => { if (alive) setData(value); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [month]);
  return (
    <>
      <PageHeading eyebrow="Rancho Grugel" title="Bom dia, equipe." description="Acompanhe a rotina e as próximas hospedagens do Rancho." action={
        <><input aria-label="Mês" className="field" type="month" value={month} onChange={(e) => setMonth(e.target.value)} /><Link className="button button-primary" href="/agendamentos/novo"><Plus size={15} /> Novo agendamento</Link></>
      } />
      {loading || !data ? <div className="card"><LoadingBlock label="Atualizando sua visão geral..." /></div> : <>
        <div className="metrics-grid">
          <div className="card metric-card"><div className="metric-top"><span className="metric-label">Hospedagens no período</span><span className="metric-icon"><CalendarDays size={16} /></span></div><div className="metric-value">{data.monthCount}</div><div className="metric-caption">Inclui reservas que atravessam o mês</div></div>
          <div className="card metric-card"><div className="metric-top"><span className="metric-label">Solicitações pendentes</span><span className="metric-icon"><ShieldCheck size={16} /></span></div><div className="metric-value">{data.pendingCount}</div><div className="metric-caption"><Link href="/aprovacoes">Revisar solicitações →</Link></div></div>
          {isAdmin && data.financial ? <>
            <div className="card metric-card"><div className="metric-top"><span className="metric-label">Recebido no mês</span><span className="metric-icon"><CircleDollarSign size={16} /></span></div><div className="metric-value metric-currency">{money(data.financial.totalReceived)}</div><div className="metric-caption">Pagamentos registrados no período selecionado</div></div>
            <div className="card metric-card"><div className="metric-top"><span className="metric-label">Devolvido no mês</span><span className="metric-icon"><ReceiptText size={16} /></span></div><div className="metric-value metric-currency">{money(data.financial.totalRefunded)}</div><div className="metric-caption">Devoluções feitas no período selecionado</div></div>
            <div className="card metric-card"><div className="metric-top"><span className="metric-label">Em caixa</span><span className="metric-icon"><Wallet size={16} /></span></div><div className="metric-value metric-currency">{money(data.financial.cashBalance)}</div><div className="metric-caption">Recebimentos menos devoluções, no total</div></div>
            <div className="card metric-card"><div className="metric-top"><span className="metric-label">Saldo a receber</span><span className="metric-icon"><Clock3 size={16} /></span></div><div className="metric-value metric-currency">{money(data.financial.totalToReceive)}</div><div className="metric-caption">Reservas confirmadas em aberto</div></div>
          </> : null}
        </div>
        <div className="dashboard-grid">
          <div className="dashboard-stack">
            <section className="card card-pad">
              <div className="card-header"><div><h2>Cobranças vencidas</h2><p>Hospedagens encerradas com pagamento pendente ou parcial.</p></div><Link href="/agendamentos">Ver agendamentos</Link></div>
              {data.pastDueBookings.length ? data.pastDueBookings.map((booking) => (
                <Link href={"/agendamentos/" + booking.id} className="list-row" key={booking.id}>
                  <div className="list-avatar"><Clock3 size={16} /></div>
                  <div className="list-main"><strong>{booking.clientName}</strong><span>Hospedagem encerrada em {shortDate(booking.endDate)}</span></div>
                  <div className="list-side"><StatusPill status={booking.paymentStatus} />{isAdmin && data.financial ? <span>{money(data.financial.debtors.find((item) => item.id === booking.id)?.balance || 0)} em aberto</span> : null}</div>
                </Link>
              )) : <EmptyState title="Nenhuma cobrança vencida" detail="As hospedagens encerradas estão pagas ou ainda não venceram." />}
            </section>
            <section className="card card-pad">
              <div className="card-header"><div><h2>{isAdmin ? "Pagamentos em aberto" : "Acompanhar pagamentos"}</h2><p>Hospedagens confirmadas com pagamento pendente ou parcial.</p></div><Link href="/agendamentos">Ver lista</Link></div>
              {data.unpaid.length ? data.unpaid.map((booking) => (
                <Link href={"/agendamentos/" + booking.id} className="list-row" key={booking.id}>
                  <div className="list-avatar">{booking.clientName.slice(0, 1).toUpperCase()}</div>
                  <div className="list-main"><strong>{booking.clientName}</strong><span>Entrada em {shortDate(booking.startDate)}</span></div>
                  <div className="list-side"><StatusPill status={booking.paymentStatus} />{isAdmin && data.financial ? <span>{money(data.financial.debtors.find((item) => item.id === booking.id)?.balance || 0)} em aberto</span> : null}</div>
                </Link>
              )) : <EmptyState title="Tudo em dia" detail="Nenhuma hospedagem confirmada está com pagamento em aberto." />}
            </section>
            {isAdmin && data.financial ? <section className="card card-pad">
              <div className="card-header"><div><h2>Clientes com saldo pendente</h2><p>Visão financeira disponível para Admin e Super Admin.</p></div></div>
              {data.financial.debtors.length ? data.financial.debtors.map((booking) => (
                <Link href={"/agendamentos/" + booking.id} className="list-row" key={booking.id}>
                  <div className="list-avatar">{booking.clientName.slice(0, 1).toUpperCase()}</div>
                  <div className="list-main"><strong>{booking.clientName}</strong><span>{shortDate(booking.startDate)} · <StatusPill status={booking.paymentStatus} /></span></div>
                  <div className="list-side"><strong>{money(booking.balance)}</strong><span>a receber</span></div>
                </Link>
              )) : <EmptyState title="Nenhum saldo pendente" detail="As hospedagens confirmadas estão pagas." />}
            </section> : null}
          </div>
          <div className="dashboard-stack">
            <section className="card next-booking">
              <div className="eyebrow">A próxima hospedagem</div>
              {data.nextBooking ? <>
                <h2>Prepare o Rancho para receber</h2>
                <div className="next-name">{data.nextBooking.clientName}</div>
                <div className="next-date">{shortDate(data.nextBooking.startDate)} – {shortDate(data.nextBooking.endDate)}</div>
                <Link href={"/agendamentos/" + data.nextBooking.id} className="button">Ver agendamento</Link>
              </> : <><h2>Nenhuma hospedagem próxima</h2><div className="next-date">Quando houver uma reserva confirmada, ela aparecerá aqui.</div><Link href="/agendamentos/novo" className="button">Criar agendamento</Link></>}
            </section>
            <section className="card card-pad">
              <div className="card-header"><div><h2>Atalhos</h2><p>Ações frequentes da equipe.</p></div></div>
              <Link href="/agendamentos/novo" className="list-row"><div className="list-avatar"><Plus size={16} /></div><div className="list-main"><strong>Novo agendamento</strong><span>Registrar uma hospedagem diretamente</span></div></Link>
              <Link href="/calendario" className="list-row"><div className="list-avatar"><CalendarDays size={16} /></div><div className="list-main"><strong>Disponibilidade</strong><span>Configurar dias que não recebem reservas</span></div></Link>
              <Link href="/aprovacoes" className="list-row"><div className="list-avatar"><ShieldCheck size={16} /></div><div className="list-main"><strong>Solicitações</strong><span>{data.pendingCount} aguardando análise</span></div></Link>
            </section>
          </div>
        </div>
      </>}
    </>
  );
}
