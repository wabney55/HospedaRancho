"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, FileText, ReceiptText, Trash2, Wallet } from "lucide-react";
import { BookingForm } from "@/components/booking-form";
import { EmptyState, LoadingBlock, Notice, PageHeading, StatusPill } from "@/components/ui";
import { dateInputValue, money, percentage, shortDate } from "@/lib/format";
import { todayDate } from "@/lib/dates";
import { paymentMethods, paymentMethodLabel } from "@/lib/payment-methods";
import { whatsappLink } from "@/lib/whatsapp";

type PaymentRow = { id: string; amount: number; paidAt: string; method: string; note: string | null };
type BookingData = {
  id: string; clientName: string; clientPhone: string; clientRG: string | null; clientCPF: string | null;
  clientAddress: string | null; clientCity: string | null; clientState: string | null;
  clientNeighborhood: string | null; clientNumber: string | null; startDate: string; endDate: string;
  totalDays: number; checkInTime: string; checkOutTime: string; totalValue: number; dailyValue: number;
  signalValue: number; paymentType: "SIGNAL_50_50" | "FULL_100"; paymentStatus: string; status: string;
  signalPaymentDate: string | null; remainingPaymentDate: string | null; fullPaymentDate: string | null; cancellationDeadline: string | null;
  totalPaid: number; balance: number; refundAmount: number; refundedAt: string | null; cashRetained: number;
  contractGenerated: boolean; contractGeneratedAt: string | null; payments: PaymentRow[];
};

export function BookingDetail({ id, role }: { id: string; role: string }) {
  const router = useRouter();
  const [booking, setBooking] = useState<BookingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState(todayDate());
  const [method, setMethod] = useState("PIX");
  const [note, setNote] = useState("");
  const [refundAmount, setRefundAmount] = useState("0");
  const [refundedAt, setRefundedAt] = useState("");
  const [refundFormOpen, setRefundFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const canManage = role === "ADMIN" || role === "SUPER_ADMIN";

  const loadBooking = useCallback(async () => {
    setLoading(true);
    const response = await fetch("/api/bookings/" + id);
    const data = await response.json();
    if (response.ok) {
      setBooking(data.booking);
      setRefundAmount(String(data.booking.refundAmount || 0));
      setRefundedAt(dateInputValue(data.booking.refundedAt));
    } else setError(data.error || "Não foi possível carregar o agendamento.");
    setLoading(false);
  }, [id]);
  useEffect(() => { void loadBooking(); }, [loadBooking]);

  async function registerPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch("/api/bookings/" + id + "/payments", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Number(amount), paidAt, method, note }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) { setError(data.error || "Não foi possível registrar o pagamento."); return; }
    setAmount(""); setNote(""); setNotice("Pagamento registrado e saldo atualizado.");
    await loadBooking();
  }

  async function saveCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch("/api/bookings/" + id + "/cancel", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refundAmount: Number(refundAmount), refundedAt }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) { setError(data.error || "Não foi possível salvar o cancelamento."); return; }
    setRefundFormOpen(false);
    setNotice(booking?.status === "CANCELADO" ? "Devolução atualizada." : "Agendamento cancelado e valores atualizados.");
    await loadBooking();
  }

  async function deleteBooking() {
    const confirmed = window.confirm("Excluir definitivamente este agendamento e todo o histórico de pagamentos? Essa ação não pode ser desfeita.");
    if (!confirmed) return;
    setDeleteBusy(true);
    setError("");
    const response = await fetch("/api/bookings/" + id, { method: "DELETE" });
    const data = await response.json();
    setDeleteBusy(false);
    if (!response.ok) { setError(data.error || "Não foi possível excluir o agendamento."); return; }
    router.push("/agendamentos");
    router.refresh();
  }

  if (loading && !booking) return <div className="card"><LoadingBlock label="Abrindo os detalhes..." /></div>;
  if (!booking) return <Notice tone="error">{error || "Agendamento não encontrado."}</Notice>;
  const contractReady = Boolean(booking.clientRG && booking.clientCPF && booking.clientAddress && booking.clientNumber && booking.clientNeighborhood && booking.clientCity && booking.clientState && booking.cancellationDeadline && booking.totalValue > 0 && (booking.paymentType !== "FULL_100" || booking.paymentStatus === "PAGO_TOTAL"));
  const canRegisterPayment = booking.status === "CONFIRMADO" && booking.balance > 0 && booking.totalValue > 0;
  const initial = {
    id: booking.id, clientName: booking.clientName, clientPhone: booking.clientPhone, clientRG: booking.clientRG,
    clientCPF: booking.clientCPF, clientAddress: booking.clientAddress, clientCity: booking.clientCity,
    clientState: booking.clientState, clientNeighborhood: booking.clientNeighborhood, clientNumber: booking.clientNumber,
    startDate: dateInputValue(booking.startDate), totalDays: booking.totalDays, checkInTime: booking.checkInTime,
    checkOutTime: booking.checkOutTime, totalValue: booking.totalValue, paymentType: booking.paymentType,
    signalValue: booking.signalValue, signalPaymentDate: booking.signalPaymentDate, remainingPaymentDate: booking.remainingPaymentDate,
    fullPaymentDate: booking.fullPaymentDate,
    cancellationDeadline: dateInputValue(booking.cancellationDeadline),
    status: booking.status,
    paymentStatus: booking.paymentStatus,
  };
  return (
    <>
      <PageHeading eyebrow="Agendamento" title={booking.clientName} description={shortDate(booking.startDate) + " – " + shortDate(booking.endDate) + " · " + booking.totalDays + (booking.totalDays === 1 ? " diária" : " diárias")} action={<><a className="button button-secondary" href={whatsappLink(booking.clientPhone)} target="_blank" rel="noopener noreferrer">WhatsApp</a><StatusPill status={booking.status} /><Link className="button button-secondary" href="/agendamentos"><ArrowLeft size={14} /> Lista</Link></>} />
      {notice ? <Notice>{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="detail-layout">
        <div><BookingForm key={booking.id} initial={initial} /></div>
        <aside className="detail-sidebar">
          <section className="card card-pad">
            <div className="card-header"><div><h2>Pagamento desta hospedagem</h2><p>Valores individuais da reserva.</p></div><ReceiptText size={16} color="#78937a" /></div>
            <div className="payment-summary">
              <div className="payment-sum-cell"><span>Valor total</span><strong>{money(booking.totalValue)}</strong></div>
              <div className="payment-sum-cell"><span>Já recebido</span><strong>{money(booking.totalPaid)}</strong></div>
              <div className="payment-sum-cell"><span>Sinal previsto · {percentage(booking.totalValue > 0 ? (booking.signalValue / booking.totalValue) * 100 : 0)}</span><strong>{money(booking.signalValue)}</strong></div>
              <div className="payment-sum-cell"><span>Saldo restante</span><strong>{money(booking.balance)}</strong></div>
              {booking.status === "CANCELADO" ? <>
                <div className="payment-sum-cell"><span>Valores devolvidos</span><strong>{money(booking.refundAmount)}</strong></div>
                <div className="payment-sum-cell"><span>Ficou no caixa</span><strong>{money(booking.cashRetained)}</strong></div>
              </> : null}
            </div>
            <div style={{ marginTop: 12 }}><StatusPill status={booking.paymentStatus} /></div>
            <hr className="divider" />
            <div className="card-header"><div><h2>Registrar pagamento</h2><p>Informe o valor, a data e o meio de recebimento.</p></div></div>
            {canRegisterPayment ? <form onSubmit={registerPayment}>
              <label className="form-field"><span className="field-label">Valor recebido (R$)</span><input className="field" required type="number" min="0.01" step="0.01" max={booking.balance} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></label>
              <label className="form-field" style={{ display: "block", marginTop: 11 }}><span className="field-label">Data</span><input className="field" type="date" required value={paidAt} onChange={(e) => setPaidAt(e.target.value)} /></label>
              <label className="form-field" style={{ display: "block", marginTop: 11 }}><span className="field-label">Meio de recebimento</span><select className="select-field" required value={method} onChange={(e) => setMethod(e.target.value)}>{paymentMethods.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label className="form-field" style={{ display: "block", marginTop: 11 }}><span className="field-label">Observação (opcional)</span><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Detalhes do pagamento" /></label>
              <button className="button button-primary" style={{ width: "100%", marginTop: 13 }} disabled={busy}>{busy ? "Registrando..." : "Registrar pagamento"}</button>
            </form> : <div className="field-hint">{booking.totalValue <= 0 ? "Defina o valor total para registrar pagamentos." : booking.status === "CANCELADO" ? "Agendamento cancelado; não é possível lançar novos pagamentos." : "Não há saldo pendente para esta reserva."}</div>}
            {booking.payments.length ? <div style={{ marginTop: 15 }}><div className="field-label">Histórico</div>
              {booking.payments.map((payment) => <div className="payment-row" key={payment.id}><div><strong>{money(payment.amount)}</strong><span>{shortDate(payment.paidAt)} · {paymentMethodLabel(payment.method)}{payment.note ? " · " + payment.note : ""}</span></div><span>Recebido</span></div>)}
            </div> : <div className="field-hint" style={{ marginTop: 14 }}>Nenhum pagamento lançado ainda.</div>}
          </section>
          <section className="card card-pad">
            <div className="card-header"><div><h2>Contrato de locação</h2><p>Gera arquivos Word e PDF com as cláusulas do modelo.</p></div><FileText size={16} color="#78937a" /></div>
            {contractReady ? <>
              <div className="contract-actions">
                <a className="button button-secondary button-small" href={"/api/bookings/" + id + "/contract?format=pdf"}><Download size={13} /> Baixar PDF</a>
                <a className="button button-secondary button-small" href={"/api/bookings/" + id + "/contract?format=docx"}><Download size={13} /> Baixar Word</a>
              </div>
              <div className="field-hint">A data será a do momento em que você baixar o contrato.</div>
              {booking.contractGeneratedAt ? <div className="field-hint">Gerado anteriormente em {shortDate(booking.contractGeneratedAt)}.</div> : null}
            </> : <div className="field-hint">{booking.paymentType === "FULL_100" && booking.paymentStatus !== "PAGO_TOTAL" ? "Registre o pagamento integral para liberar este contrato." : "Preencha documentos, endereço e a data limite da cláusula 6.1 no formulário."}</div>}
          </section>
          <section className="card card-pad">
            <div className="card-header"><div><h2>Encerrar hospedagem</h2><p>Registre o valor e a data devolvidos ao cancelar.</p></div><Wallet size={16} color="#78937a" /></div>
            {booking.status !== "CANCELADO" ? <button className="button button-danger" onClick={() => setRefundFormOpen((open) => !open)}><Trash2 size={14} /> Cancelar agendamento</button> : <>
              <StatusPill status={booking.status} />
              <div className="field-hint" style={{ marginTop: 9 }}>Saldo a receber zerado. O valor devolvido e o que permaneceu no caixa estão no resumo acima.</div>
              <button className="button button-secondary button-small" style={{ marginTop: 12 }} onClick={() => setRefundFormOpen((open) => !open)}>{refundFormOpen ? "Fechar devolução" : "Registrar / editar devolução"}</button>
            </>}
            {refundFormOpen ? <form onSubmit={saveCancellation} style={{ marginTop: 14 }}>
              <label className="form-field"><span className="field-label">Valor devolvido (R$)</span><input className="field" required type="number" min="0" max={booking.totalPaid} step="0.01" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} /></label>
              <label className="form-field" style={{ display: "block", marginTop: 11 }}><span className="field-label">Data da devolução{Number(refundAmount) > 0 ? " *" : " (se houve devolução)"}</span><input className="field" type="date" required={Number(refundAmount) > 0} value={refundedAt} onChange={(e) => setRefundedAt(e.target.value)} /></label>
              <div className="field-hint">Valor recebido nesta reserva: {money(booking.totalPaid)}. O valor devolvido não pode ser maior que o recebido.</div>
              <button className="button button-primary" style={{ width: "100%", marginTop: 13 }} disabled={busy}>{busy ? "Salvando..." : booking.status === "CANCELADO" ? "Salvar devolução" : "Confirmar cancelamento"}</button>
            </form> : null}
            {canManage ? <div style={{ borderTop: "1px solid var(--line, #e5e9e3)", marginTop: 18, paddingTop: 14 }}>
              <div className="field-hint" style={{ marginBottom: 9 }}>A exclusão definitiva também apaga o histórico de pagamentos deste agendamento.</div>
              <button className="button button-danger button-small" disabled={deleteBusy} onClick={deleteBooking}><Trash2 size={13} /> {deleteBusy ? "Excluindo..." : "Excluir agendamento definitivamente"}</button>
            </div> : null}
          </section>
        </aside>
      </div>
    </>
  );
}
