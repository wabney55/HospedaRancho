"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Trees, LockKeyhole, UserRound } from "lucide-react";
import { Notice } from "@/components/ui";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      username: form.get("username"),
      password: form.get("password"),
      redirect: false,
    });
    setBusy(false);
    if (result?.error) {
      setError("Usuário ou senha não conferem. Verifique os dados e tente novamente.");
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }
  return (
    <div className="login-box">
      <div className="login-brand">
        <div className="brand-icon"><Trees size={21} /></div>
        <div><strong>Rancho Grugel</strong><span>Painel de gestão</span></div>
      </div>
      <div className="eyebrow">Acesso da equipe</div>
      <h2>Bom ter você por aqui.</h2>
      <p>Entre com seu usuário e senha para continuar.</p>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <form className="login-form" onSubmit={submit}>
        <label className="form-field">
          <span className="field-label">Usuário</span>
          <div className="search-field"><UserRound size={15} /><input className="field" name="username" autoComplete="username" required minLength={3} placeholder="Seu usuário" /></div>
        </label>
        <label className="form-field">
          <span className="field-label">Senha</span>
          <div className="search-field"><LockKeyhole size={15} /><input className="field" name="password" type="password" autoComplete="current-password" required minLength={8} placeholder="Sua senha" /></div>
        </label>
        <button className="button button-primary" disabled={busy}>{busy ? "Entrando..." : "Entrar no painel"}</button>
      </form>
      <div className="login-footnote">Acesso restrito à equipe do Rancho.</div>
    </div>
  );
}
