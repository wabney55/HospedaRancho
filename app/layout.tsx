import type { Metadata } from "next";
import "@/app/globals.css";

export const metadata: Metadata = {
  title: "Rancho Grugel | Gestão da pousada",
  description: "Reservas, calendário e pagamentos do Rancho Veraneio Pousada.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
