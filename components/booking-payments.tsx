"use client";

import { FormEvent, useState } from "react";
import { ReceiptText } from "lucide-react";
import { Notice, StatusPill } from "@/components/ui";
import { money, percentage, shortDate } from "@/lib/format";
import { todayDate } from "@/lib/dates";
import { paymentMethods, paymentMethodLabel } from "@/lib/payment-methods";

type PaymentRow = { id: string; amount: number; paidAt: string; method: string; note: string | null; status: string; canceledAt: string | null };
type BookingPaymentsData = {
  id: string; totalValue: number; signalValue: number; paymentStatus: string; status: string;
  totalPaid: number; balance: number; refundAmount: number; cashRetained: number; payments: PaymentRow[];
};

export function BookingPayments({ booking, onUpdated }: { booking: BookingPaymentsData; onUpdated: () => Promise<void> }) {
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState(todayDate());
  const [method, setMethod] = useState("PIX");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canRegisterPayment = booking.status === "CONFIRMADO" && booking.balance > 0 && booking.totalValue > 0;

  async function registerPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/bookings/" + booking.id + "/payments", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(amount), paidAt, method, note }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível registrar o pagamento.");
      setAmount(""); setNote(""); setNotice("Pagamento registrado e saldo atualizado.");
      await onUpdated();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Não foi possível registrar o pagamento.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="booking-payment-layout">
    {notice ? <Notice>{notice}</Notice> : null}
    {error ? <Notice tone="error">{error}</Notice> : null}
    <section className="card card-pad">
      <div className="card-header"><div><h2>Resumo dos pagamentos</h2><p>Valores registrados para esta hospedagem.</p></div><ReceiptText size={17} color="#78937a" /></div>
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
    </section>
    <div className="booking-payment-grid">
      <section className="card card-pad">
        <div className="card-header"><div><h2>Histórico</h2><p>Pagamentos recebidos e cancelados nesta reserva.</p></div></div>
        {booking.payments.length ? booking.payments.map((payment) => <div className="payment-row" key={payment.id}>
          <div><strong>{money(payment.amount)}</strong><span>{shortDate(payment.paidAt)} · {paymentMethodLabel(payment.method)}{payment.note ? " · " + payment.note : ""}</span></div>
          <StatusPill status={payment.status} />
        </div>) : <div className="field-hint">Nenhum pagamento lançado ainda.</div>}
      </section>
      <section className="card card-pad">
        <div className="card-header"><div><h2>Registrar pagamento</h2><p>Informe o valor, a data e o meio de recebimento.</p></div></div>
        {canRegisterPayment ? <form onSubmit={registerPayment}>
          <label className="form-field"><span className="field-label">Valor recebido (R$)</span><input className="field" required type="number" min="0.01" step="0.01" max={booking.balance} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0,00" /></label>
          <label className="form-field" style={{ display: "block", marginTop: 11 }}><span className="field-label">Data</span><input className="field" type="date" required value={paidAt} onChange={(event) => setPaidAt(event.target.value)} /></label>
          <label className="form-field" style={{ display: "block", marginTop: 11 }}><span className="field-label">Meio de recebimento</span><select className="select-field" required value={method} onChange={(event) => setMethod(event.target.value)}>{paymentMethods.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label className="form-field" style={{ display: "block", marginTop: 11 }}><span className="field-label">Observação (opcional)</span><input className="field" value={note} maxLength={250} onChange={(event) => setNote(event.target.value)} placeholder="Detalhes do pagamento" /></label>
          <button className="button button-primary" style={{ width: "100%", marginTop: 13 }} disabled={busy}>{busy ? "Registrando..." : "Registrar pagamento"}</button>
        </form> : <div className="field-hint">{booking.totalValue <= 0 ? "Defina o valor total do agendamento para registrar pagamentos." : booking.status === "CANCELADO" ? "Agendamento cancelado; não é possível lançar novos pagamentos." : "Não há saldo pendente para esta reserva."}</div>}
      </section>
    </div>
  </div>;
}

