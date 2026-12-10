"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { LoadingBlock, Notice, PageHeading } from "@/components/ui";

type ContractSettings = {
  name: string;
  nationality: string;
  maritalStatus: string;
  rg: string;
  cpf: string;
  address: string;
  phone: string;
};

const emptySettings: ContractSettings = {
  name: "",
  nationality: "",
  maritalStatus: "",
  rg: "",
  cpf: "",
  address: "",
  phone: "",
};

const fields: Array<{ key: keyof ContractSettings; label: string; placeholder: string; maxLength: number }> = [
  { key: "name", label: "Nome completo ou razão social", placeholder: "Nome de quem aluga a pousada", maxLength: 120 },
  { key: "nationality", label: "Nacionalidade", placeholder: "Brasileira", maxLength: 60 },
  { key: "maritalStatus", label: "Estado civil", placeholder: "Casado(a), solteiro(a)...", maxLength: 60 },
  { key: "rg", label: "RG", placeholder: "Número do RG", maxLength: 40 },
  { key: "cpf", label: "CPF ou CNPJ", placeholder: "Número do CPF ou CNPJ", maxLength: 30 },
  { key: "address", label: "Endereço completo", placeholder: "Rua, número, bairro, cidade e estado", maxLength: 250 },
  { key: "phone", label: "Telefone", placeholder: "(65) 99999-9999", maxLength: 30 },
];

export function ContractSettingsForm() {
  const [settings, setSettings] = useState<ContractSettings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/settings/contract")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar os dados.");
        if (active) setSettings({ ...emptySettings, ...data.settings });
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar os dados.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/settings/contract", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar os dados.");
      setSettings({ ...emptySettings, ...data.settings });
      setNotice("Dados do locador salvos. Eles serão usados nos próximos contratos.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível salvar os dados.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="Configurações"
        title="Dados do contrato"
        description="Atualize as informações do responsável pela pousada que aparecem como LOCADOR nos contratos."
        action={<Link className="button button-secondary" href="/configuracoes"><ArrowLeft size={15} /> Voltar</Link>}
      />
      <section className="card card-pad">
        <div className="card-header"><div><h2>Responsável pela pousada</h2><p>Os dados são salvos no sistema e usados nos próximos contratos gerados.</p></div></div>
        {notice ? <Notice>{notice}</Notice> : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        {loading ? <LoadingBlock label="Carregando dados do contrato..." /> : <form onSubmit={save}>
          <div className="form-grid form-grid-3">
            {fields.map((field) => <label className="form-field" key={field.key}>
              <span className="field-label">{field.label} *</span>
              <input
                className="field"
                required
                maxLength={field.maxLength}
                value={settings[field.key]}
                placeholder={field.placeholder}
                onChange={(event) => setSettings((current) => ({ ...current, [field.key]: event.target.value }))}
              />
            </label>)}
          </div>
          <p className="field-hint" style={{ marginTop: 12 }}>Os dados do LOCATÁRIO (hóspede) são preenchidos ou alterados na ficha de cada agendamento, na seção “Dados do locatário no contrato”.</p>
          <button className="button button-primary" type="submit" style={{ marginTop: 16 }} disabled={saving}>{saving ? "Salvando..." : <><Save size={15} /> Salvar dados do contrato</>}</button>
        </form>}
      </section>
    </>
  );
}
