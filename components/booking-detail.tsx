"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, FileText, Trash2, Wallet } from "lucide-react";
import { BookingForm } from "@/components/booking-form";
import { BookingPayments } from "@/components/booking-payments";
import { LoadingBlock, Notice, PageHeading, StatusPill } from "@/components/ui";
import { dateInputValue, money, shortDate } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";

type PaymentRow = { id: string; amount: number; paidAt: string; method: string; note: string | null; status: string; canceledAt: string | null };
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
  const [refundAmount, setRefundAmount] = useState("0");
  const [refundedAt, setRefundedAt] = useState("");
  const [refundFormOpen, setRefundFormOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"booking" | "payments">("booking");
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

  async function saveCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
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
    setDeleteBusy(true); setError("");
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
  const initial = {
    id: booking.id, clientName: booking.clientName, clientPhone: booking.clientPhone, clientRG: booking.clientRG,
    clientCPF: booking.clientCPF, clientAddress: booking.clientAddress, clientCity: booking.clientCity,
    clientState: booking.clientState, clientNeighborhood: booking.clientNeighborhood, clientNumber: booking.clientNumber,
    startDate: dateInputValue(booking.startDate), totalDays: booking.totalDays, checkInTime: booking.checkInTime,
    checkOutTime: booking.checkOutTime, totalValue: booking.totalValue, paymentType: booking.paymentType,
    signalValue: booking.signalValue, signalPaymentDate: booking.signalPaymentDate, remainingPaymentDate: booking.remainingPaymentDate,
    fullPaymentDate: booking.fullPaymentDate, cancellationDeadline: dateInputValue(booking.cancellationDeadline),
    status: booking.status, paymentStatus: booking.paymentStatus,
  };

  return <>
    <PageHeading eyebrow="Agendamento" title={booking.clientName} description={shortDate(booking.startDate) + " – " + shortDate(booking.endDate) + " · " + booking.totalDays + (booking.totalDays === 1 ? " diária" : " diárias")} action={<><a className="button button-secondary" href={whatsappLink(booking.clientPhone)} target="_blank" rel="noopener noreferrer">WhatsApp</a><StatusPill status={booking.status} /><Link className="button button-secondary" href="/agendamentos"><ArrowLeft size={14} /> Lista</Link></>} />
    {notice ? <Notice>{notice}</Notice> : null}
    {error ? <Notice tone="error">{error}</Notice> : null}
    <nav className="booking-tabs" role="tablist" aria-label="Seções do agendamento">
      <button type="button" role="tab" aria-selected={activeTab === "booking"} aria-controls="booking-details-tab" className={activeTab === "booking" ? "booking-tab active" : "booking-tab"} onClick={() => setActiveTab("booking")}>Dados da hospedagem</button>
      <button type="button" role="tab" aria-selected={activeTab === "payments"} aria-controls="booking-payments-tab" className={activeTab === "payments" ? "booking-tab active" : "booking-tab"} onClick={() => setActiveTab("payments")}>Pagamentos {booking.totalPaid > 0 ? "· registrado" : ""}</button>
    </nav>
    {activeTab === "payments" ? <section id="booking-payments-tab" role="tabpanel"><BookingPayments booking={booking} onUpdated={loadBooking} /></section> :
      <section id="booking-details-tab" role="tabpanel" className="detail-layout">
        <div><BookingForm key={booking.id} initial={initial} /></div>
        <aside className="detail-sidebar">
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
              <div className="field-hint" style={{ marginTop: 9 }}>Saldo a receber zerado. O valor devolvido e o que permaneceu no caixa estão na aba Pagamentos.</div>
              <button className="button button-secondary button-small" style={{ marginTop: 12 }} onClick={() => setRefundFormOpen((open) => !open)}>{refundFormOpen ? "Fechar devolução" : "Registrar / editar devolução"}</button>
            </>}
            {refundFormOpen ? <form onSubmit={saveCancellation} style={{ marginTop: 14 }}>
              <label className="form-field"><span className="field-label">Valor devolvido (R$)</span><input className="field" required type="number" min="0" max={booking.totalPaid} step="0.01" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} /></label>
              <label className="form-field" style={{ display: "block", marginTop: 11 }}><span className="field-label">Data da devolução{Number(refundAmount) > 0 ? " *" : " (se houve devolução)"}</span><input className="field" type="date" required={Number(refundAmount) > 0} value={refundedAt} onChange={(event) => setRefundedAt(event.target.value)} /></label>
              <div className="field-hint">Valor recebido nesta reserva: {money(booking.totalPaid)}. O valor devolvido não pode ser maior que o recebido.</div>
              <button className="button button-primary" style={{ width: "100%", marginTop: 13 }} disabled={busy}>{busy ? "Salvando..." : booking.status === "CANCELADO" ? "Salvar devolução" : "Confirmar cancelamento"}</button>
            </form> : null}
            {canManage ? <div style={{ borderTop: "1px solid var(--line, #e5e9e3)", marginTop: 18, paddingTop: 14 }}>
              <div className="field-hint" style={{ marginBottom: 9 }}>A exclusão definitiva também apaga o histórico de pagamentos deste agendamento.</div>
              <button className="button button-danger button-small" disabled={deleteBusy} onClick={deleteBooking}><Trash2 size={13} /> {deleteBusy ? "Excluindo..." : "Excluir agendamento definitivamente"}</button>
            </div> : null}
          </section>
        </aside>
      </section>}
  </>;
}

