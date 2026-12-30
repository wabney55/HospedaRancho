"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { CalendarCheck, Trees } from "lucide-react";
import { Notice } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { todayDate } from "@/lib/dates";

type Availability = "idle" | "checking" | "available" | "unavailable";
type CalendarAvailability = { busyDates: string[]; blockedDates: string[] };

function changeMonth(month: string, offset: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + offset, 1)).toISOString().slice(0, 7);
}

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
  const [trackingHref, setTrackingHref] = useState("");
  const today = todayDate();
  const currentMonth = today.slice(0, 7);
  const [calendarMonth, setCalendarMonth] = useState(currentMonth);
  const [calendarAvailability, setCalendarAvailability] = useState<CalendarAvailability>({ busyDates: [], blockedDates: [] });
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState("");

  useEffect(() => {
    let alive = true;
    setCalendarLoading(true);
    setCalendarError("");
    fetch("/api/public/availability?month=" + calendarMonth)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar o calendário.");
        return data as CalendarAvailability;
      })
      .then((data) => { if (alive) setCalendarAvailability(data); })
      .catch((cause) => { if (alive) setCalendarError(cause instanceof Error ? cause.message : "Não foi possível carregar o calendário."); })
      .finally(() => { if (alive) setCalendarLoading(false); });
    return () => { alive = false; };
  }, [calendarMonth]);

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

  const busyDates = useMemo(() => new Set(calendarAvailability.busyDates), [calendarAvailability.busyDates]);
  const blockedDates = useMemo(() => new Set(calendarAvailability.blockedDates), [calendarAvailability.blockedDates]);
  const monthStart = new Date(calendarMonth + "-01T00:00:00Z");
  const monthEnd = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0));
  const firstWeekday = monthStart.getUTCDay();
  const numberOfDays = monthEnd.getUTCDate();
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: numberOfDays }, (_, index) => index + 1),
  ];
  const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(monthStart);
  const lastCalendarMonth = changeMonth(currentMonth, 12);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startDate || availability !== "available") { setError("Escolha um período disponível antes de enviar."); return; }
    setBusy(true); setError("");
    const response = await fetch("/api/public/requests", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientName, clientPhone, startDate, totalDays: Number(totalDays) }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) { setError(data.error || "Não foi possível enviar seu pedido."); setAvailability("unavailable"); return; }
    if (data.booking?.id && data.trackingToken) {
      const params = new URLSearchParams({ id: data.booking.id, token: data.trackingToken });
      setTrackingHref("/acompanhar?" + params.toString());
    }
    setSuccess(true);
  }

  if (success) return <div className="card public-card"><div className="brand-icon" style={{ marginBottom: 18 }}><CalendarCheck size={21} /></div><div className="eyebrow">Pedido enviado</div><h1>Obrigado, {clientName.split(" ")[0]}.</h1><p>Recebemos seu pedido para {shortDate(startDate)} a {shortDate(endDate)}. A equipe do Rancho vai revisar as datas e entrar em contato pelo telefone informado.</p><div className="notice notice-info">Este pedido ainda não confirma a hospedagem.</div>{trackingHref ? <div className="notice notice-success">Guarde este link para acompanhar o status: <a href={trackingHref}>Acompanhar minha solicitação</a>.</div> : null}<button className="button button-secondary" onClick={() => window.location.reload()}>Fazer outro pedido</button></div>;

  return <div className="card public-card">
    <div className="public-brand"><div className="brand-icon"><Trees size={21} /></div><div><strong>Rancho Grugel</strong><span>Rancho Veraneio Pousada · Indiavaí-MT</span></div></div>
    <div className="eyebrow">Solicitação de hospedagem</div>
    <h1>Planeje seus dias no Rancho.</h1>
    <p>Escolha uma data no calendário para consultar os dias livres. Nossa equipe confirmará sua solicitação com você.</p>
    {error ? <Notice tone="error">{error}</Notice> : null}
    <form onSubmit={submit}>
      <label className="form-field" style={{ display: "block", marginBottom: 13 }}><span className="field-label">Seu nome completo</span><input className="field" required minLength={2} maxLength={120} value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Como podemos chamar você?" /></label>
      <label className="form-field" style={{ display: "block", marginBottom: 20 }}><span className="field-label">Telefone para contato</span><input className="field" required minLength={8} value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="(65) 99999-9999" /></label>

      <section className="client-calendar" aria-label="Calendário de disponibilidade">
        <div className="client-calendar-header">
          <div><span className="field-label">Disponibilidade</span><h2>{monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</h2></div>
          <div className="client-calendar-nav">
            <button type="button" className="icon-button" aria-label="Mês anterior" disabled={calendarMonth <= currentMonth || calendarLoading} onClick={() => setCalendarMonth((month) => changeMonth(month, -1))}>‹</button>
            <button type="button" className="icon-button" aria-label="Próximo mês" disabled={calendarMonth >= lastCalendarMonth || calendarLoading} onClick={() => setCalendarMonth((month) => changeMonth(month, 1))}>›</button>
          </div>
        </div>
        <div className="client-calendar-grid client-calendar-weekdays" aria-hidden="true">
          {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => <span key={day}>{day}</span>)}
        </div>
        <div className="client-calendar-grid">
          {calendarCells.map((day, index) => {
            if (day === null) return <span className="client-calendar-empty" key={"blank-" + index} />;
            const date = calendarMonth + "-" + String(day).padStart(2, "0");
            const isBusy = busyDates.has(date);
            const isBlocked = blockedDates.has(date);
            const isPast = date < today;
            const unavailable = isBusy || isBlocked || isPast;
            const selected = date === startDate && !unavailable;
            const classes = ["client-calendar-day", isBusy ? "client-calendar-day-busy" : "", isBlocked && !isBusy ? "client-calendar-day-blocked" : "", isPast ? "client-calendar-day-past" : "", selected ? "client-calendar-day-selected" : ""].filter(Boolean).join(" ");
            return <button type="button" key={date} className={classes} disabled={calendarLoading || Boolean(calendarError) || unavailable} aria-label={date + (isBusy ? ", ocupado" : isBlocked ? ", indisponível" : "")} aria-pressed={selected} onClick={() => { setStartDate(date); setError(""); }}>{day}</button>;
          })}
        </div>
        <div className="client-calendar-legend">
          <span><i className="client-calendar-dot client-calendar-dot-free" />Livre</span>
          <span><i className="client-calendar-dot client-calendar-dot-busy" />Ocupado</span>
          <span><i className="client-calendar-dot client-calendar-dot-blocked" />Indisponível</span>
        </div>
        <div className="client-calendar-privacy">O calendário mostra apenas a disponibilidade, sem dados de outros hóspedes.</div>
        {calendarLoading ? <div className="field-hint" role="status">Carregando disponibilidade...</div> : null}
        {calendarError ? <div className="client-calendar-error" role="alert">{calendarError}</div> : null}
      </section>

      <div className="form-grid" style={{ marginTop: 17 }}>
        <label className="form-field"><span className="field-label">Data de entrada desejada</span><input className="field" required min={today} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></label>
        <label className="form-field"><span className="field-label">Quantidade de diárias</span><input className="field" required type="number" min="1" max="90" value={totalDays} onChange={(e) => setTotalDays(e.target.value)} /></label>
      </div>
      {availability === "checking" ? <div className="field-hint" style={{ marginTop: 10 }}>Consultando o período escolhido...</div> : null}
      {availability === "available" ? <div className="notice notice-success" style={{ marginTop: 12, marginBottom: 0 }}>O período de {shortDate(startDate)} a {shortDate(endDate)} está disponível para solicitar.</div> : null}
      {availability === "unavailable" && startDate ? <div className="notice notice-error" style={{ marginTop: 12, marginBottom: 0 }}>O período está indisponível. Escolha outras datas no calendário.</div> : null}
      <button className="button button-primary" style={{ width: "100%", marginTop: 18 }} disabled={busy || availability !== "available"}>{busy ? "Enviando pedido..." : "Solicitar hospedagem"}</button>
      <div className="field-hint" style={{ textAlign: "center", marginTop: 11 }}>O envio não confirma a reserva. O Rancho retornará para você.</div>
    </form>
  </div>;
}
