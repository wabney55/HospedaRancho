import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="login-page">
      <section className="login-art">
        <div className="brand-lockup">
          <div className="brand-icon"><span>✦</span></div>
          <div><strong>Rancho Grugel</strong><span>Rancho Veraneio Pousada</span></div>
        </div>
        <div className="login-art-content">
          <div className="eyebrow">Hospitalidade em Indiavaí</div>
          <h1>Um lugar para desacelerar.</h1>
          <p>Organize hospedagens, disponibilidade e pagamentos em um só lugar, com a tranquilidade do Rancho.</p>
        </div>
        <div className="login-bottom">Rancho Grugel · Indiavaí, Mato Grosso</div>
      </section>
      <section className="login-form-side"><LoginForm /></section>
    </main>
  );
}
