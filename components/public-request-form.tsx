"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarCheck, Trees } from "lucide-react";
import { Notice } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { todayDate } from "@/lib/dates";

type Availability = "idle" | "checking" | "available" | "unavailable";

export function PublicRequestForm() {
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [startDate, setStartDate] = useState("");
  const [totalDays, setTotalDays] = useState("1");
  const [availability, setAvailability] = useState<Availability>("idle");
  const [endDate, setEndDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  useEffect(() => {
    const days = Number(totalDays);
    if (!startDate || !Number.isInteger(days) || days < 1 || days > 90) { setAvailability("idle"); return; }
    let alive = true;
    setAvailability("checking");
    const timer = setTimeout(() => {
      fetch("/api/public/availability?start=" + startDate + "&days=" + days)
        .then((response) => response.json())
        .then((data) => {
          if (!alive) return;
          setAvailability(data.available ? "available" : "unavailable");
          setEndDate(data.endDate || "");
        })
        .catch(() => { if (alive) setAvailability("unavailable"); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [startDate, totalDays]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (availability !== "available") { setError("Escolha um período que esteja disponível."); return; }
    setBusy(true); setError("");
    const response = await fetch("/api/public/requests", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientName, clientPhone, startDate, totalDays: Number(totalDays) }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) { setError(data.error || "Não foi possível enviar seu pedido."); setAvailability("unavailable"); return; }
    setSuccess(true);
  }

  if (success) return <div className="card public-card"><div className="brand-icon" style={{ marginBottom: 18 }}><CalendarCheck size={21} /></div><div className="eyebrow">Pedido enviado</div><h1>Obrigado, {clientName.split(" ")[0]}.</h1><p>Recebemos seu pedido para {shortDate(startDate)} a {shortDate(endDate)}. A equipe do Rancho vai revisar as datas e entrar em contato pelo telefone informado.</p><div className="notice notice-info">Este pedido ainda não confirma a hospedagem.</div><button className="button button-secondary" onClick={() => window.location.reload()}>Fazer outro pedido</button></div>;

  return <div className="card public-card">
    <div className="public-brand"><div className="brand-icon"><Trees size={21} /></div><div><strong>Rancho Grugel</strong><span>Rancho Veraneio Pousada · Indiavaí-MT</span></div></div>
    <div className="eyebrow">Solicitação de hospedagem</div>
    <h1>Planeje seus dias no Rancho.</h1>
    <p>Informe seus dados e o período desejado. Nossa equipe confirmará a disponibilidade com você.</p>
    {error ? <Notice tone="error">{error}</Notice> : null}
    <form onSubmit={submit}>
      <label className="form-field" style={{ display: "block", marginBottom: 13 }}><span className="field-label">Seu nome completo</span><input className="field" required minLength={2} maxLength={120} value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Como podemos chamar você?" /></label>
      <label className="form-field" style={{ display: "block", marginBottom: 13 }}><span className="field-label">Telefone para contato</span><input className="field" required minLength={8} value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="(65) 99999-9999" /></label>
      <div className="form-grid">
        <label className="form-field"><span className="field-label">Data de entrada desejada</span><input className="field" required min={todayDate()} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label className="form-field"><span className="field-label">Quantidade de diárias</span><input className="field" required type="number" min="1" max="90" value={totalDays} onChange={(e) => setTotalDays(e.target.value)} /></label>
      </div>
      {availability === "checking" ? <div className="field-hint" style={{ marginTop: 10 }}>Consultando disponibilidade...</div> : null}
      {availability === "available" ? <div className="notice notice-success" style={{ marginTop: 12, marginBottom: 0 }}>O período de {shortDate(startDate)} a {shortDate(endDate)} está disponível para solicitar.</div> : null}
      {availability === "unavailable" && startDate ? <div className="notice notice-error" style={{ marginTop: 12, marginBottom: 0 }}>Esse período está indisponível. Tente outras datas.</div> : null}
      <button className="button button-primary" style={{ width: "100%", marginTop: 18 }} disabled={busy || availability !== "available"}>{busy ? "Enviando pedido..." : "Solicitar hospedagem"}</button>
      <div className="field-hint" style={{ textAlign: "center", marginTop: 11 }}>O envio não confirma a reserva. O Rancho retornará para você.</div>
    </form>
  </div>;
}
