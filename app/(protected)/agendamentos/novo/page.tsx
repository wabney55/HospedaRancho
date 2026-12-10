import { BookingForm } from "@/components/booking-form";
import { PageHeading } from "@/components/ui";

export default function NewBookingPage() {
  return (
    <>
      <PageHeading eyebrow="Reservas" title="Novo agendamento" description="Registre uma nova hospedagem e organize seus dados de pagamento." />
      <BookingForm />
    </>
  );
}
