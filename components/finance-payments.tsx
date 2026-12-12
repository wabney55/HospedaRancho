"use client";

import { FormEvent, Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Check, Pencil, Search, Trash2, X } from "lucide-react";
import { EmptyState, LoadingBlock, Notice, PageHeading, StatusPill } from "@/components/ui";
import { FinanceTabs } from "@/components/finance-tabs";
import { currentMonth } from "@/lib/dates";
import { dateInputValue, money, shortDate } from "@/lib/format";
import { paymentMethods, paymentMethodLabel } from "@/lib/payment-methods";

type PaymentRow = {
  id: string;
  amount: number;
  paidAt: string;
  status: "RECEBIDO" | "CANCELADO";
  canceledAt: string | null;
  method: string;
  note: string | null;
  booking: { id: string; clientName: string; startDate: string; endDate: string; totalDays: number; status: string };
};

export function FinancePayments({ role }: { role: string }) {
  const isManager = role === "ADMIN" || role === "SUPER_ADMIN";
  const [month, setMonth] = useState(currentMonth());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("TODOS");
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<PaymentRow | null>(null);
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [method, setMethod] = useState("PIX");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/payments?month=" + month);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar os pagamentos.");
      setPayments(data.payments || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Não foi possível carregar os pagamentos.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => { void loadPayments(); }, [loadPayments]);

  const filtered = useMemo(() => payments.filter((payment) => {
    const matchesSearch = payment.booking.clientName.toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR"));
    const matchesStatus = statusFilter === "TODOS" || payment.status === statusFilter;
    return matchesSearch && matchesStatus;
  }), [payments, search, statusFilter]);
  const receiptActionIds = useMemo(() => {
    const bookingIds = new Set<string>();
    const paymentIds = new Set<string>();
    for (const payment of payments) {
      if (payment.status === "RECEBIDO" && !bookingIds.has(payment.booking.id)) {
        bookingIds.add(payment.booking.id);
        paymentIds.add(payment.id);
      }
    }
    return paymentIds;
  }, [payments]);
  const receivedTotal = isManager ? payments.filter((payment) => payment.status === "RECEBIDO").reduce((sum, payment) => sum + payment.amount, 0) : 0;
  const canceledTotal = isManager ? payments.filter((payment) => payment.status === "CANCELADO").reduce((sum, payment) => sum + payment.amount, 0) : 0;

  function startEditing(payment: PaymentRow) {
    setEditing(payment);
    setAmount(String(payment.amount));
    setPaidAt(dateInputValue(payment.paidAt));
    setMethod(payment.method);
    setNote(payment.note || "");
    setError("");
    setNotice("");
  }

  function stopEditing() {
    setEditing(null);
    setError("");
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/payments/" + editing.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(amount), paidAt, method, note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível editar o pagamento.");
      setEditing(null); setNotice("Pagamento atualizado e totais recalculados.");
      await loadPayments();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível editar o pagamento.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelPayment(payment: PaymentRow) {
    if (!window.confirm("Cancelar este pagamento? O valor deixará de compor os totais e os recibos, mas o registro ficará no histórico.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/payments/" + payment.id + "/cancel", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível cancelar o pagamento.");
      if (editing?.id === payment.id) setEditing(null);
      setNotice("Pagamento cancelado. Os valores da hospedagem e do caixa foram atualizados.");
      await loadPayments();
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Não foi possível cancelar o pagamento.");
    } finally {
      setBusy(false);
    }
  }

  async function deletePayment(payment: PaymentRow) {
    if (!window.confirm("Excluir definitivamente este pagamento? Essa ação remove o registro do histórico e não pode ser desfeita.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/payments/" + payment.id, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível excluir o pagamento.");
      if (editing?.id === payment.id) setEditing(null);
      setNotice("Pagamento excluído e totais recalculados.");
      await loadPayments();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Não foi possível excluir o pagamento.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <PageHeading eyebrow="Financeiro" title={isManager ? "Pagamentos" : "Recebimentos"} description={isManager ? "Edite valores, cancele recebimentos ou exclua lançamentos. Os cancelamentos ficam no histórico." : "Consulte, edite ou cancele recebimentos e emita recibos com o total das parcelas."} action={<input aria-label="Filtrar por mês" className="field" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />} />
    <FinanceTabs active="payments" role={role} />
    {notice ? <Notice>{notice}</Notice> : null}
    {error ? <Notice tone="error">{error}</Notice> : null}
    {isManager ? <div className="finance-summary-grid">
      <section className="card metric-card"><div className="metric-label">Recebido no mês</div><div className="metric-value metric-currency">{money(receivedTotal)}</div><div className="metric-caption">Pagamentos ativos no período</div></section>
      <section className="card metric-card"><div className="metric-label">Pagamentos cancelados</div><div className="metric-value metric-currency">{money(canceledTotal)}</div><div className="metric-caption">Mantidos no histórico, fora do caixa</div></section>
    </div> : null}
    <section className="card card-pad finance-payment-card">
      <div className="card-header"><div><h2>{isManager ? "Lançamentos" : "Recebimentos"}</h2><p>{isManager ? "Alterações refletem no saldo do agendamento, no painel e no caixa." : "O recibo considera todos os pagamentos recebidos na hospedagem."}</p></div><CalendarClock size={18} color="#78937a" /></div>
      <div className="toolbar finance-toolbar">
        <label className="finance-search"><Search size={15} /><input className="field" aria-label="Buscar pelo nome do cliente" placeholder="Buscar cliente" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <select aria-label="Filtrar situação do pagamento" className="select-field" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="TODOS">Todos os pagamentos</option><option value="RECEBIDO">Recebidos</option><option value="CANCELADO">Cancelados</option></select>
        <span className="status-pill">{filtered.length} recebimento{filtered.length === 1 ? "" : "s"}</span>
      </div>
      {loading ? <LoadingBlock label="Carregando pagamentos..." /> : filtered.length ? <div className="receipt-table-wrap">
        <table className="receipt-table finance-table">
          <thead><tr><th>Data</th><th>Cliente</th><th>Hospedagem</th><th>Valor</th><th>Recebimento</th><th>Situação</th><th>Ações</th></tr></thead>
          <tbody>{filtered.map((payment) => <Fragment key={payment.id}>
            <tr className={payment.status === "CANCELADO" ? "payment-canceled-row" : undefined}>
              <td>{shortDate(payment.paidAt)}</td>
              <td><strong>{payment.booking.clientName}</strong>{payment.note ? <span className="receipt-note">{payment.note}</span> : null}</td>
              <td><Link href={"/agendamentos/" + payment.booking.id}>{shortDate(payment.booking.startDate)} – {shortDate(payment.booking.endDate)}</Link></td>
              <td><strong>{money(payment.amount)}</strong></td>
              <td>{paymentMethodLabel(payment.method)}</td>
              <td><StatusPill status={payment.status} />{payment.canceledAt ? <span className="receipt-note">Cancelado em {shortDate(payment.canceledAt)}</span> : null}</td>
              <td><div className="finance-actions">
                {payment.status === "RECEBIDO" ? <>
                  <button className="button button-secondary button-small" type="button" disabled={busy} onClick={() => editing?.id === payment.id ? stopEditing() : startEditing(payment)}><Pencil size={13} /> Editar</button>
                  <button className="button button-danger button-small" type="button" disabled={busy} onClick={() => void cancelPayment(payment)}><X size={13} /> Cancelar</button>
                </> : null}
                {isManager ? <button className="button button-danger button-small" type="button" disabled={busy} onClick={() => void deletePayment(payment)} aria-label={"Excluir pagamento de " + payment.booking.clientName}><Trash2 size={13} /> Excluir</button> : null}
                {receiptActionIds.has(payment.id) ? <a className="button button-secondary button-small" href={"/api/receipts/booking/" + payment.booking.id}>Recibo total</a> : null}
              </div></td>
            </tr>
            {editing?.id === payment.id ? <tr><td colSpan={7}>
              <form className="finance-edit-form" onSubmit={saveEdit}>
                <label className="form-field"><span className="field-label">Valor pago (R$)</span><input className="field" required type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
                <label className="form-field"><span className="field-label">Data</span><input className="field" required type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} /></label>
                <label className="form-field"><span className="field-label">Meio de recebimento</span><select className="select-field" required value={method} onChange={(event) => setMethod(event.target.value)}>{paymentMethods.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
                <label className="form-field"><span className="field-label">Observação</span><input className="field" maxLength={250} value={note} onChange={(event) => setNote(event.target.value)} /></label>
                <div className="finance-edit-actions"><button type="button" className="button button-secondary button-small" disabled={busy} onClick={stopEditing}><X size={13} /> Fechar</button><button type="submit" className="button button-primary button-small" disabled={busy}><Check size={13} /> {busy ? "Salvando..." : "Salvar alterações"}</button></div>
              </form>
            </td></tr> : null}
          </Fragment>)}</tbody>
        </table>
      </div> : <EmptyState title="Nenhum pagamento encontrado" detail={isManager ? "Ajuste os filtros ou registre um pagamento na aba Pagamentos do agendamento correspondente." : "Os recebimentos do mês selecionado aparecerão aqui."} />}
      {!loading && payments.length >= 500 ? <div className="field-hint">Exibindo os 500 lançamentos mais recentes do mês.</div> : null}
    </section>
  </>;
}

