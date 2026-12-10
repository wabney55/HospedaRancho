"use client";

import { FormEvent, useEffect, useState } from "react";
import { UserPlus, UserRoundCog } from "lucide-react";
import { EmptyState, LoadingBlock, Notice, PageHeading, StatusPill } from "@/components/ui";

type UserRow = { id: string; username: string; name: string; email: string | null; role: string; isActive: boolean };

export function UsersManager({ actorRole }: { actorRole: string }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "USER">("USER");

  async function load() {
    setLoading(true);
    const response = await fetch("/api/users");
    const data = await response.json();
    if (response.ok) setUsers(data.users || []);
    else setError(data.error || "Não foi possível carregar os usuários.");
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);
  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const response = await fetch("/api/users", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, name, email, password, role }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) { setError(data.error || "Não foi possível criar o usuário."); return; }
    setUsername(""); setName(""); setEmail(""); setPassword("");
    setNotice("Usuário criado.");
    await load();
  }
  async function updateUser(user: UserRow, updates: Record<string, unknown>) {
    setError(""); setNotice("");
    const response = await fetch("/api/users/" + user.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const data = await response.json();
    if (!response.ok) { setError(data.error || "Não foi possível atualizar o usuário."); return; }
    setNotice("Permissões atualizadas.");
    await load();
  }
  async function editUser(event: FormEvent<HTMLFormElement>, user: UserRow) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const updates: Record<string, unknown> = {
      name: String(form.get("name") || ""),
      email: String(form.get("email") || ""),
    };
    const newPassword = String(form.get("password") || "");
    if (newPassword) updates.password = newPassword;
    await updateUser(user, updates);
  }
  async function toggleActive(user: UserRow) {
    setError(""); setNotice("");
    if (user.isActive) {
      const response = await fetch("/api/users/" + user.id, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) { setError(data.error || "Não foi possível desativar o usuário."); return; }
    } else {
      const response = await fetch("/api/users/" + user.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: true }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error || "Não foi possível reativar o usuário."); return; }
    }
    setNotice(user.isActive ? "Usuário desativado." : "Usuário reativado.");
    await load();
  }
  return (
    <>
      <PageHeading eyebrow="Acesso da equipe" title="Usuários e permissões" description="Crie contas para quem organiza reservas e pagamentos na pousada." />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}
      <div className="detail-layout">
        <section className="card card-pad">
          <div className="card-header"><div><h2>Equipe cadastrada</h2><p>O Super Admin é protegido e não pode ser desativado.</p></div><UserRoundCog size={17} color="#78937a" /></div>
          {loading ? <LoadingBlock label="Carregando usuários..." /> : users.length ? <div className="user-list">
            {users.map((user) => <article className="user-row" key={user.id}>
              <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
              <div className="user-row-main"><strong>{user.name}</strong><span>@{user.username}{user.email ? " · " + user.email : ""}</span></div>
              <div className="user-row-actions">
                {user.role === "SUPER_ADMIN" ? <StatusPill status={user.role} /> : <>
                  <select aria-label={"Perfil de " + user.name} className="select-field" style={{ minWidth: 100, width: 110 }} value={user.role} onChange={(event) => updateUser(user, { role: event.target.value })}>
                    <option value="USER">Operador</option><option value="ADMIN">Admin</option>
                  </select>
                  <button className={"button button-small " + (user.isActive ? "button-danger" : "button-secondary")} onClick={() => toggleActive(user)}>{user.isActive ? "Desativar" : "Reativar"}</button>
                </>}
              </div>
              {user.role !== "SUPER_ADMIN" && !user.isActive ? <StatusPill status="CANCELADO" /> : null}
              {(user.role !== "SUPER_ADMIN" || actorRole === "SUPER_ADMIN") ? <details className="user-edit">
                <summary>Editar dados</summary>
                <form onSubmit={(event) => editUser(event, user)}>
                  <label><span className="field-label">Nome</span><input className="field" name="name" required minLength={2} defaultValue={user.name} /></label>
                  <label><span className="field-label">E-mail</span><input className="field" name="email" type="email" defaultValue={user.email || ""} /></label>
                  <label><span className="field-label">Nova senha (opcional)</span><input className="field" name="password" type="password" minLength={8} placeholder="Deixe em branco para manter" /></label>
                  <button className="button button-secondary button-small">Salvar dados</button>
                </form>
              </details> : null}
            </article>)}
          </div> : <EmptyState title="Nenhum usuário cadastrado" detail="Crie uma conta para a equipe da pousada." />}
        </section>
        <section className="card card-pad">
          <div className="card-header"><div><h2>Novo usuário</h2><p>A senha deve ter ao menos 8 caracteres.</p></div><UserPlus size={17} color="#78937a" /></div>
          <form onSubmit={createUser}>
            <label className="form-field" style={{ display: "block", marginBottom: 12 }}><span className="field-label">Nome completo</span><input className="field" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="form-field" style={{ display: "block", marginBottom: 12 }}><span className="field-label">Nome de usuário</span><input className="field" required minLength={3} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Ex.: maria_operadora" /></label>
            <label className="form-field" style={{ display: "block", marginBottom: 12 }}><span className="field-label">E-mail (opcional)</span><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="form-field" style={{ display: "block", marginBottom: 12 }}><span className="field-label">Senha inicial</span><input className="field" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <label className="form-field" style={{ display: "block" }}><span className="field-label">Perfil</span><select className="select-field" value={role} onChange={(e) => setRole(e.target.value as "ADMIN" | "USER")}><option value="USER">Usuário comum / operador</option><option value="ADMIN">Admin</option></select></label>
            <div className="field-hint" style={{ margin: "9px 0 14px" }}>Operadores acessam os valores de cada reserva, mas não veem os totais financeiros.</div>
            <button className="button button-primary" disabled={busy}><UserPlus size={14} /> {busy ? "Criando..." : "Criar usuário"}</button>
          </form>
        </section>
      </div>
    </>
  );
}
