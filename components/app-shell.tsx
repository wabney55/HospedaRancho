"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  CalendarDays, CircleDollarSign, ClipboardList, DoorOpen, Home,
  Settings, ShieldCheck, Users, X, Menu, Trees,
} from "lucide-react";
import type { CurrentUser } from "@/lib/permissions";
import { StatusPill } from "@/components/ui";

const mainLinks = [
  { href: "/dashboard", label: "Visão geral", icon: Home },
  { href: "/agendamentos", label: "Agendamentos", icon: ClipboardList },
  { href: "/calendario", label: "Disponibilidade", icon: CalendarDays },
  { href: "/aprovacoes", label: "Solicitações", icon: ShieldCheck, approvals: true },
];

export function AppShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const links = [
    ...mainLinks,
    ...(user.role === "ADMIN" || user.role === "SUPER_ADMIN" ? [{ href: "/financeiro", label: "Financeiro", icon: CircleDollarSign }] : []),
    ...(user.role === "ADMIN" || user.role === "SUPER_ADMIN" ? [{ href: "/usuarios", label: "Equipe", icon: Users }] : []),
    { href: "/configuracoes", label: "Configurações", icon: Settings },
  ];
  return (
    <div className="app-frame">
      {open ? <button className="mobile-scrim" onClick={() => setOpen(false)} aria-label="Fechar menu" /> : null}
      <aside className={"sidebar " + (open ? "sidebar-open" : "")}>
        <div className="brand-lockup">
          <div className="brand-icon"><Trees size={23} /></div>
          <div><strong>Rancho Grugel</strong><span>Rancho Veraneio Pousada</span></div>
          <button className="icon-button sidebar-close" onClick={() => setOpen(false)} aria-label="Fechar menu"><X size={18} /></button>
        </div>
        <div className="property-tag"><span className="live-dot" />Painel da pousada</div>
        <nav className="nav-list" aria-label="Navegação principal">
          <span className="nav-label">MENU</span>
          {links.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/") || (item.href === "/financeiro" && pathname.startsWith("/recibos"));
            return (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={"nav-link " + (active ? "active" : "")}>
                <Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-card">
            <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
            <div className="user-meta"><strong>{user.name}</strong><StatusPill status={user.role} /></div>
            <button className="icon-button logout-button" onClick={() => signOut({ callbackUrl: "/login" })} aria-label="Sair"><DoorOpen size={17} /></button>
          </div>
        </div>
      </aside>
      <main className="main-area">
        <header className="mobile-topbar">
          <button className="icon-button" onClick={() => setOpen(true)} aria-label="Abrir menu"><Menu size={21} /></button>
          <div className="mobile-brand"><Trees size={18} /> Rancho Grugel</div>
          <div className="avatar avatar-small">{user.name.slice(0, 1).toUpperCase()}</div>
        </header>
        <div className="content-wrap">{children}</div>
        <footer className="app-footer">Rancho Grugel <span>•</span> Indiavaí, Mato Grosso</footer>
      </main>
    </div>
  );
}

