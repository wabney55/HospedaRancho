"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calculator, FileText } from "lucide-react";
import { Notice } from "@/components/ui";
import { money, percentage, shortDate } from "@/lib/format";
import { paymentMethods } from "@/lib/payment-methods";

type BookingInitial = {
  id?: string;
  clientName?: string;
  clientPhone?: string;
  clientRG?: string | null;
  clientCPF?: string | null;
  clientAddress?: string | null;
  clientCity?: string | null;
  clientState?: string | null;
  clientNeighborhood?: string | null;
  clientNumber?: string | null;
  startDate?: string;
  totalDays?: number;
  checkInTime?: string;
  checkOutTime?: string;
  totalValue?: number;
  signalValue?: number;
  paymentType?: "SIGNAL_50_50" | "FULL_100";
  paymentStatus?: string;
  signalPaymentDate?: string | null;
  remainingPaymentDate?: string | null;
  fullPaymentDate?: string | null;
  cancellationDeadline?: string | null;
  status?: string;
};

export function BookingForm({ initial }: { initial?: BookingInitial }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [contractDetails, setContractDetails] = useState(false);
  const [clientName, setClientName] = useState(initial?.clientName || "");
  const [clientPhone, setClientPhone] = useState(initial?.clientPhone || "");
  const [clientRG, setClientRG] = useState(initial?.clientRG || "");
  const [clientCPF, setClientCPF] = useState(initial?.clientCPF || "");
  const [clientAddress, setClientAddress] = useState(initial?.clientAddress || "");
  const [clientCity, setClientCity] = useState(initial?.clientCity || "");
  const [clientState, setClientState] = useState(initial?.clientState || "");
  const [clientNeighborhood, setClientNeighborhood] = useState(initial?.clientNeighborhood || "");
  const [clientNumber, setClientNumber] = useState(initial?.clientNumber || "");
  const [startDate, setStartDate] = useState(initial?.startDate?.slice(0, 10) || "");
  const [totalDays, setTotalDays] = useState(String(initial?.totalDays || 1));
  const [checkInTime, setCheckInTime] = useState(initial?.checkInTime || "14:00");
  const [checkOutTime, setCheckOutTime] = useState(initial?.checkOutTime || "11:00");
  const [totalValue, setTotalValue] = useState(String(initial?.totalValue ?? ""));
  const [paymentType, setPaymentType] = useState<"SIGNAL_50_50" | "FULL_100">(initial?.paymentType || "SIGNAL_50_50");
  const [initialPaymentMethod, setInitialPaymentMethod] = useState("PIX");
  const [signalValue, setSignalValue] = useState(initial?.signalValue != null ? String(initial.signalValue) : "");
  const [signalPaymentDate, setSignalPaymentDate] = useState(initial?.signalPaymentDate?.slice(0, 10) || "");
  const [remainingPaymentDate, setRemainingPaymentDate] = useState(initial?.remainingPaymentDate?.slice(0, 10) || "");
  const [fullPaymentDate, setFullPaymentDate] = useState(initial?.fullPaymentDate?.slice(0, 10) || "");
  const [cancellationDeadline, setCancellationDeadline] = useState(initial?.cancellationDeadline?.slice(0, 10) || "");
  const [availability, setAvailability] = useState<"idle" | "checking" | "available" | "unavailable" | "error">("idle");
  const [availabilityReason, setAvailabilityReason] = useState<string | null>(null);
  const [availabilityDate, setAvailabilityDate] = useState<string | null>(null);
  const days = Math.max(1, Number(totalDays) || 1);
  const total = Math.max(0, Number(totalValue) || 0);
  const signalAmount = Math.max(0, Number(signalValue) || 0);
  const signalPercentage = total > 0 ? (signalAmount / total) * 100 : 0;
  const remainingAfterSignal = Math.max(0, total - signalAmount);
  const endDate = useMemo(() => {
    if (!startDate) return "";
    const date = new Date(startDate + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }, [startDate, days]);

  useEffect(() => {
    const requestedDays = Number(totalDays);
    if (!startDate || !Number.isInteger(requestedDays) || requestedDays < 1 || requestedDays > 90) {
      setAvailability("idle");
      setAvailabilityReason(null);
      return;
    }
    let alive = true;
    setAvailability("checking");
    setAvailabilityReason(null);
    setAvailabilityDate(null);
    const params = new URLSearchParams({ start: startDate, days: String(requestedDays) });
    if (initial?.id) params.set("excludeId", initial.id);
    const timer = window.setTimeout(() => {
      fetch("/api/bookings/availability?" + params.toString())
        .then((response) => response.json().then((data) => ({ response, data })))
        .then(({ response, data }) => {
          if (!alive) return;
          setAvailabilityReason(data.reason || null);
          setAvailabilityDate(data.conflictDate || null);
          setAvailability(response.ok ? (data.available ? "available" : "unavailable") : "error");
        })
        .catch(() => { if (alive) setAvailability("error"); });
    }, 200);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [startDate, totalDays, initial?.id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (availability !== "available") {
      setError(availability === "checking" ? "Aguarde a verificação da disponibilidade." : "Escolha um período disponível antes de salvar.");
      return;
    }
    setBusy(true);
    setError("");
    if (contractDetails && (!clientRG || !clientCPF || !clientAddress || !clientNeighborhood || !clientNumber || !clientCity || !clientState)) {
      setBusy(false);
      setError("Para preparar o contrato, preencha RG, CPF/CNPJ e todos os campos do endereço.");
      return;
    }
    if (contractDetails && !cancellationDeadline) {
      setBusy(false);
      setError("Informe a data limite de desistência para preencher a cláusula 6.1.");
      return;
    }
    if (contractDetails && initial?.status === "PENDENTE_APROVACAO") {
      setBusy(false);
      setError("A solicitação precisa ser aprovada antes de gerar o contrato.");
      return;
    }
    const payload = {
      clientName, clientPhone, clientRG, clientCPF, clientAddress, clientCity, clientState,
      clientNeighborhood, clientNumber, startDate, totalDays: days, checkInTime, checkOutTime,
      totalValue: total, paymentType, signalValue: paymentType === "SIGNAL_50_50" ? signalAmount : total,
      initialPaymentMethod, signalPaymentDate, remainingPaymentDate, fullPaymentDate, cancellationDeadline,
    };
    const response = await fetch(initial?.id ? "/api/bookings/" + initial.id : "/api/bookings", {
      method: initial?.id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setError(data.error || "Não foi possível salvar o agendamento.");
      return;
    }
    const savedId = initial?.id || data.booking?.id;
    const paidInFullAtCreation = !initial?.id && paymentType === "FULL_100";
    const canGenerateAfterSave = paymentType === "SIGNAL_50_50" || paidInFullAtCreation || initial?.paymentStatus === "PAGO_TOTAL";
    if (contractDetails && savedId && canGenerateAfterSave) {
      const contractResponse = await fetch("/api/bookings/" + savedId + "/contract?format=pdf");
      if (contractResponse.ok) {
        const file = await contractResponse.blob();
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "contrato-rancho-grugel.pdf";
        anchor.click();
        URL.revokeObjectURL(url);
      } else {
        const contractError = await contractResponse.json().catch(() => ({}));
        setError(contractError.error || "O agendamento foi salvo, mas o contrato não pôde ser gerado.");
        setBusy(false);
        if (savedId) router.push("/agendamentos/" + savedId);
        return;
      }
    }
    if (savedId) window.location.assign("/agendamentos/" + savedId);
    else router.push("/agendamentos");
  }

  return (
    <form onSubmit={submit}>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <section className="card form-section">
        <h2>Quem vai se hospedar?</h2>
        <p className="section-description">Dados básicos do cliente para identificar a reserva.</p>
        <div className="form-grid">
          <label className="form-field"><span className="field-label">Nome completo *</span><input className="field" required minLength={2} maxLength={120} value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Nome do cliente" /></label>
          <label className="form-field"><span className="field-label">Telefone *</span><input className="field" required value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="(65) 99999-9999" /></label>
        </div>
      </section>
      <section className="card form-section">
        <h2>Período da hospedagem</h2>
        <p className="section-description">O dia de saída é calculado a partir da entrada e da quantidade de diárias.</p>
        <div className="form-grid form-grid-3">
          <label className="form-field"><span className="field-label">Entrada *</span><input className="field" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">Quantidade de diárias *</span><input className="field" type="number" min="1" max="90" required value={totalDays} onChange={(e) => setTotalDays(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">Saída calculada</span><input className="field" type="date" readOnly value={endDate} /></label>
          <label className="form-field"><span className="field-label">Horário de entrada</span><input className="field" type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">Horário de saída</span><input className="field" type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} /></label>
        </div>
        {availability === "checking" ? <div className="availability-feedback" role="status">Verificando se o período está livre...</div> : null}
        {availability === "available" ? <div className="availability-feedback availability-feedback-ok" role="status">Período disponível para agendamento.</div> : null}
        {availability === "unavailable" ? <div className="availability-feedback availability-feedback-busy" role="status">{availabilityReason === "blocked-day" ? "O período inclui um dia bloqueado na configuração do Rancho." : "Já existe uma hospedagem ou solicitação neste período."}{availabilityDate ? " A data em conflito é " + shortDate(availabilityDate) + "." : ""}</div> : null}
        {availability === "error" ? <div className="availability-feedback availability-feedback-busy" role="status">Não foi possível consultar a disponibilidade. Atualize as datas e tente novamente.</div> : null}
      </section>
      <section className="card form-section">
        <h2>Valores e pagamento</h2>
        <p className="section-description">Os valores ficam associados a esta hospedagem e podem ser atualizados depois.</p>
        <div className="form-grid">
          <label className="form-field"><span className="field-label">Valor total (R$) *</span><input className="field" type="number" min="0.01" step="0.01" required value={totalValue} onChange={(e) => setTotalValue(e.target.value)} placeholder="0,00" /></label>
          <label className="form-field"><span className="field-label">Forma de pagamento *</span>
            <select className="select-field" value={paymentType} onChange={(e) => setPaymentType(e.target.value as "SIGNAL_50_50" | "FULL_100")}>
              <option value="SIGNAL_50_50">Sinal informado + restante</option><option value="FULL_100">Pagamento integral</option>
            </select>
          </label>
          {paymentType === "SIGNAL_50_50" ? <>
            <label className="form-field"><span className="field-label">Valor do sinal (R$) *</span><input className="field" type="number" required min="0.01" max={total || undefined} step="0.01" value={signalValue} onChange={(e) => setSignalValue(e.target.value)} placeholder="Informe o valor do sinal" /></label>
            <label className="form-field"><span className="field-label">Data prevista do sinal *</span><input className="field" type="date" required value={signalPaymentDate} onChange={(e) => setSignalPaymentDate(e.target.value)} /></label>
            <label className="form-field"><span className="field-label">Data prevista do restante *</span><input className="field" type="date" required value={remainingPaymentDate} onChange={(e) => setRemainingPaymentDate(e.target.value)} /></label>
          </> : <>
            <label className="form-field"><span className="field-label">Data do pagamento integral *</span><input className="field" type="date" required value={fullPaymentDate} onChange={(e) => setFullPaymentDate(e.target.value)} /></label>
            {!initial?.id ? <label className="form-field"><span className="field-label">Meio de recebimento *</span><select className="select-field" value={initialPaymentMethod} onChange={(e) => setInitialPaymentMethod(e.target.value)}>{paymentMethods.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}</select></label> : null}
          </>}
        </div>
        <div className="calculated-row">
          <div className="calculated-box"><span><Calculator size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />Valor por diária</span><strong>{money(total / days)}</strong></div>
          <div className="calculated-box"><span>{paymentType === "SIGNAL_50_50" ? "Sinal · " + percentage(signalPercentage) : "Pagamento integral"}</span><strong>{money(paymentType === "SIGNAL_50_50" ? signalAmount : total)}</strong></div>
          <div className="calculated-box"><span>{paymentType === "SIGNAL_50_50" ? "Saldo após o sinal" : "Saldo restante"}</span><strong>{money(paymentType === "SIGNAL_50_50" ? remainingAfterSignal : 0)}</strong></div>
        </div>
      </section>
      <section className="card form-section">
        <h2>Dados do locatário no contrato</h2>
        <p className="section-description">O contrato só poderá ser gerado quando todos os dados abaixo estiverem preenchidos.</p>
        <label className="checkbox-row" style={{ marginBottom: 16 }}>
          <input type="checkbox" checked={contractDetails} onChange={(e) => setContractDetails(e.target.checked)} />
          <span><strong>Gerar contrato após salvar.</strong><br />Marque para tornar os dados pessoais e o endereço obrigatórios e baixar o contrato em PDF depois de salvar.</span>
        </label>
        <div className="form-grid form-grid-3">
          <label className="form-field"><span className="field-label">RG{contractDetails ? " *" : ""}</span><input className="field" required={contractDetails} value={clientRG} onChange={(e) => setClientRG(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">CPF/CNPJ{contractDetails ? " *" : ""}</span><input className="field" required={contractDetails} value={clientCPF} onChange={(e) => setClientCPF(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">Rua / avenida{contractDetails ? " *" : ""}</span><input className="field" required={contractDetails} value={clientAddress} onChange={(e) => setClientAddress(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">Número{contractDetails ? " *" : ""}</span><input className="field" required={contractDetails} value={clientNumber} onChange={(e) => setClientNumber(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">Bairro{contractDetails ? " *" : ""}</span><input className="field" required={contractDetails} value={clientNeighborhood} onChange={(e) => setClientNeighborhood(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">Cidade{contractDetails ? " *" : ""}</span><input className="field" required={contractDetails} value={clientCity} onChange={(e) => setClientCity(e.target.value)} /></label>
          <label className="form-field"><span className="field-label">Estado{contractDetails ? " *" : ""}</span><input className="field" required={contractDetails} value={clientState} onChange={(e) => setClientState(e.target.value)} placeholder="MT" /></label>
        </div>
        <div className="field-hint"><FileText size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />A data do contrato será preenchida no momento da geração.</div>
      </section>
      <section className="card form-section">
        <h2>Desistência do contrato</h2>
        <p className="section-description">Esta data será inserida na cláusula 6.1: prazo para o locatário comunicar a desistência.</p>
        <label className="form-field" style={{ maxWidth: 360 }}>
          <span className="field-label">Comunicada até{contractDetails ? " *" : ""}</span>
          <input className="field" type="date" required={contractDetails} value={cancellationDeadline} onChange={(e) => setCancellationDeadline(e.target.value)} />
        </label>
      </section>
      <div className="form-footer">
        <Link className="button button-secondary" href={initial?.id ? "/agendamentos/" + initial.id : "/agendamentos"}><ArrowLeft size={15} /> Voltar</Link>
        <div className="form-actions"><button className="button button-primary" disabled={busy || availability !== "available"}>{busy ? "Salvando..." : initial?.id ? "Salvar alterações" : "Criar agendamento"}</button></div>
      </div>
    </form>
  );
}
