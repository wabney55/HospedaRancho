import Link from "next/link";
import { CalendarDays, ClipboardList, FileText, KeyRound, ShieldCheck, UsersRound } from "lucide-react";
import { PageHeading } from "@/components/ui";
import { requireUser } from "@/lib/permissions";

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeading eyebrow="Painel" title="Configurações" description="Ajustes simples para manter a operação da pousada organizada." />
      <div className="settings-links">
        <Link className="card settings-link" href="/calendario"><div className="settings-link-icon"><CalendarDays size={18} /></div><div><strong>Dias sem hospedagem</strong><span>Defina os dias da semana que ficam bloqueados.</span></div></Link>
        <Link className="card settings-link" href="/agendamentos"><div className="settings-link-icon"><ClipboardList size={18} /></div><div><strong>Dados dos locatários</strong><span>Abra um agendamento para atualizar os dados do hóspede no contrato.</span></div></Link>
        {user.role !== "USER" ? <Link className="card settings-link" href="/usuarios"><div className="settings-link-icon"><UsersRound size={18} /></div><div><strong>Equipe e permissões</strong><span>Crie contas e ajuste os perfis dos usuários.</span></div></Link> : null}
        {user.role !== "USER" ? <Link className="card settings-link" href="/configuracoes/contrato"><div className="settings-link-icon"><FileText size={18} /></div><div><strong>Dados do contrato</strong><span>Atualize os dados do locador que aparecem nos contratos.</span></div></Link> : null}
        <Link className="card settings-link" href="/aprovacoes"><div className="settings-link-icon"><ShieldCheck size={18} /></div><div><strong>Aprovações</strong><span>Revise os pedidos enviados pelos clientes.</span></div></Link>
        <div className="card settings-link"><div className="settings-link-icon"><KeyRound size={18} /></div><div><strong>Segurança da conta</strong><span>As senhas são armazenadas com hash e não ficam visíveis à equipe.</span></div></div>
      </div>
      <section className="card card-pad" style={{ marginTop: 15 }}>
        <div className="card-header"><div><h2>Link público de agendamento</h2><p>Compartilhe este endereço para receber solicitações dos clientes.</p></div></div>
        <Link className="button button-secondary" href="/agendar">Abrir formulário público ↗</Link>
      </section>
    </>
  );
}
