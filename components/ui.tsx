import type { ReactNode } from "react";

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {action ? <div className="heading-action">{action}</div> : null}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const labels: Record<string, string> = {
    PENDENTE: "Pendente",
    SINAL_PAGO: "Sinal pago",
    PAGO_PARCIAL: "Parcial",
    PAGO_TOTAL: "Pago",
    PENDENTE_APROVACAO: "Aguardando aprovação",
    CONFIRMADO: "Confirmado",
    REJEITADO: "Rejeitado",
    CANCELADO: "Cancelado",
    RECEBIDO: "Recebido",
    CONCLUIDO: "Concluído",
    ADMIN: "Admin",
    USER: "Operador",
    SUPER_ADMIN: "Super Admin",
  };
  return <span className={"status-pill status-" + status.toLowerCase()}>{labels[status] ?? status}</span>;
}

export function Notice({ children, tone = "success" }: { children: ReactNode; tone?: "success" | "error" | "info" }) {
  return <div className={"notice notice-" + tone} role="status">{children}</div>;
}

export function LoadingBlock({ label = "Carregando..." }: { label?: string }) {
  return <div className="loading-block"><span className="spinner" />{label}</div>;
}

export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-state"><span className="empty-mark">✦</span><strong>{title}</strong><p>{detail}</p></div>;
}

