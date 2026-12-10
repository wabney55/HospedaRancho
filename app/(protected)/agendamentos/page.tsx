import { BookingList } from "@/components/booking-list";
import { requireUser } from "@/lib/permissions";

export default async function BookingsPage() {
  const user = await requireUser();
  return <BookingList role={user.role} />;
}
