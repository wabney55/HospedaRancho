import { BookingDetail } from "@/components/booking-detail";
import { requireUser } from "@/lib/permissions";

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  return <BookingDetail id={id} role={user.role} />;
}
