"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Clock3, X } from "lucide-react";
import { EmptyState, LoadingBlock, Notice, PageHeading } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";

type RequestRow = { id: string; clientName: string; clientPhone: string; startDate: string; endDate: string; totalDays: number; createdAt: string };

export function Approvals() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  async function load() {
    setLoading(true);
    const response = await fetch("/api/approvals");
    const data = await response.json();
    if (response.ok) setRows(data.bookings || []);
    else setError(data.error || "Não foi possível carregar as solicitações.");
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);
  async function decide(id: string, action: "CONFIRMADO" | "REJEITADO") {
    const reason = action === "REJEITADO" ? window.prompt("Informe o motivo da rejeição:") : "";
    if (action === "REJEITADO" && (!reason || reason.trim().length < 3)) return;
    setBusyId(id); setError(""); setNotice("");
    const response = await fetch("/api/approvals", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, reason }),
    });
    const data = await response.json();
    setBusyId("");
    if (!response.ok) { setError(data.error || "Não foi possível atualizar a solicitação."); return; }
    setNotice(action === "CONFIRMADO" ? "Solicitação aprovada e hospedagem confirmada." : "Solicitação rejeitada.");
    await load();
  }
  return (
    <>
      <PageHeading eyebrow="Solicitações públicas" title="Aprovações" description="Revise os pedidos enviados pela página pública de agendamento." action={<Link className="button button-secondary" href="/agendar">Abrir formulário público ↗</Link>} />
      {notice ? <Notice>{notice}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="card card-pad">
        <div className="card-header"><div><h2>Pedidos aguardando análise</h2><p>As datas são conferidas novamente no momento da aprovação.</p></div><span className="status-pill">{rows.length} pendente{rows.length === 1 ? "" : "s"}</span></div>
        {loading ? <LoadingBlock label="Buscando pedidos..." /> : rows.length ? <div className="approval-list">
          {rows.map((row) => <article className="card approval-card" key={row.id}>
            <div className="list-avatar"><Clock3 size={16} /></div>
            <div className="approval-main">
              <h3>{row.clientName}</h3>
              <p><a aria-label={"Abrir WhatsApp com " + row.clientName} href={whatsappLink(row.clientPhone)} target="_blank" rel="noopener noreferrer">{row.clientPhone}</a> · {shortDate(row.startDate)} – {shortDate(row.endDate)} · {row.totalDays} {row.totalDays === 1 ? "diária" : "diárias"}</p>
              <p>Enviado em {shortDate(row.createdAt)}</p>
            </div>
            <div className="approval-actions">
              <button className="button button-primary button-small" disabled={busyId === row.id} onClick={() => decide(row.id, "CONFIRMADO")}><Check size={14} /> Aprovar</button>
              <button className="button button-danger button-small" disabled={busyId === row.id} onClick={() => decide(row.id, "REJEITADO")}><X size={14} /> Rejeitar</button>
            </div>
          </article>)}
        </div> : <EmptyState title="Sem solicitações pendentes" detail="Quando um cliente pedir uma hospedagem em /agendar, o pedido aparecerá aqui." />}
      </div>
    </>
  );
}
