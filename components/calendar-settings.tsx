"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, Save } from "lucide-react";
import { EmptyState, LoadingBlock, Notice, PageHeading } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { currentMonth } from "@/lib/dates";

const weekdays = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
type CalendarBooking = { id: string; clientName: string; startDate: string; endDate: string; status: string };

export function CalendarSettings() {
  const [month, setMonth] = useState(currentMonth());
  const [blocked, setBlocked] = useState<number[]>([]);
  const [bookings, setBookings] = useState<CalendarBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    const [daysResponse, bookingResponse] = await Promise.all([
      fetch("/api/settings/blocked-days"),
      fetch("/api/bookings?month=" + month),
    ]);
    const daysData = await daysResponse.json();
    const bookingData = await bookingResponse.json();
    if (daysResponse.ok) setBlocked((daysData.blockedDays || []).filter((day: { isBlocked: boolean }) => day.isBlocked).map((day: { dayOfWeek: number }) => day.dayOfWeek));
    else setError(daysData.error || "Não foi possível carregar os dias bloqueados.");
    if (bookingResponse.ok) setBookings(bookingData.bookings || []);
    else setError(bookingData.error || "Não foi possível carregar as hospedagens.");
    setLoading(false);
  }, [month]);
  useEffect(() => { void load(); }, [load]);

  const calendar = useMemo(() => {
    const [year, monthNumber] = month.split("-").map(Number);
    const firstDay = new Date(Date.UTC(year, monthNumber - 1, 1));
    const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const cells: Array<{ date: string; day: number; state: string; clientName?: string }> = [];
    for (let i = 0; i < firstDay.getUTCDay(); i++) cells.push({ date: "", day: 0, state: "blank" });
    const today = new Date().toISOString().slice(0, 10);
    for (let day = 1; day <= count; day++) {
      const value = new Date(Date.UTC(year, monthNumber - 1, day)).toISOString().slice(0, 10);
      const weekday = new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay();
      const booking = bookings.find((item) => item.status !== "CANCELADO" && item.status !== "REJEITADO" && value >= item.startDate.slice(0, 10) && value < item.endDate.slice(0, 10));
      const state = booking ? "occupied" : blocked.includes(weekday) ? "blocked" : "available";
      cells.push({ date: value, day, state: value === today ? state + " today" : state, clientName: booking?.clientName });
    }
    return cells;
  }, [month, blocked, bookings]);

  async function saveDays() {
    setSaving(true); setError(""); setNotice("");
    const response = await fetch("/api/settings/blocked-days", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockedDays: blocked }),
    });
    const data = await response.json();
    setSaving(false);
    if (!response.ok) { setError(data.error || "Não foi possível salvar os dias."); return; }
    setNotice("Dias bloqueados atualizados.");
    await load();
  }

  return (
    <>
      <PageHeading eyebrow="Agenda" title="Disponibilidade" description="Defina dias fixos sem hospedagens e veja como está o calendário do mês." action={<Link className="button button-secondary" href="/agendamentos"><CalendarDays size={15} /> Ver agendamentos</Link>} />
      {notice ? <Notice>{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="calendar-top">
        <section className="card card-pad">
          <div className="card-header"><div><h2>Dias da semana bloqueados</h2><p>Não serão aceitas novas hospedagens que incluam esses dias.</p></div></div>
          <div className="weekday-options">
            {weekdays.map((day, index) => <label className="weekday-toggle" key={day}><span>{day}</span><input type="checkbox" checked={blocked.includes(index)} onChange={(event) => setBlocked((current) => event.target.checked ? [...current, index].sort() : current.filter((value) => value !== index))} /></label>)}
          </div>
          <button className="button button-primary" style={{ marginTop: 14 }} onClick={saveDays} disabled={saving}><Save size={14} /> {saving ? "Salvando..." : "Salvar disponibilidade"}</button>
        </section>
        <section className="card card-pad">
          <div className="card-header"><div><h2>O que cada cor representa</h2><p>Os pedidos pendentes também seguram as datas até serem analisados.</p></div></div>
          <div className="calendar-legend"><span><i className="legend-dot" /> Disponível</span><span><i className="legend-dot red" /> Dia bloqueado</span><span><i className="legend-dot blue" /> Com hospedagem ou pedido</span></div>
          <div className="field-hint" style={{ marginTop: 16 }}>Para bloquear uma data especial, use os dias da semana correspondentes. Uma reserva aprovada permanece visível no calendário.</div>
        </section>
      </div>
      <section className="card card-pad">
        <div className="card-header"><div><h2>Calendário</h2><p>Confira os dias livres e os períodos reservados.</p></div><input aria-label="Mês do calendário" className="field" type="month" style={{ width: 160 }} value={month} onChange={(e) => setMonth(e.target.value)} /></div>
        {loading ? <LoadingBlock label="Carregando calendário..." /> : <>
          <div className="month-calendar">
            {weekdays.map((day) => <div className="calendar-weekday" key={day}>{day.slice(0, 3)}</div>)}
            {calendar.map((cell, index) => <div className={"calendar-day " + cell.state} key={cell.date || "blank-" + index} title={cell.clientName ? "Hospedagem: " + cell.clientName : cell.state === "blocked" ? "Dia bloqueado" : "Disponível"}>{cell.day ? <><div className="day-number">{cell.day}</div>{cell.clientName ? <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 8 }}>{cell.clientName.split(" ")[0]}</div> : null}</> : null}</div>)}
          </div>
          {!calendar.length ? <EmptyState title="Selecione um mês" detail="Escolha o mês que deseja consultar." /> : null}
        </>}
      </section>
    </>
  );
}
