import { BookingList } from "@/components/booking-list";
import { requireUser } from "@/lib/permissions";
import { addDays, parseDay, todayDate } from "@/lib/dates";

export default async function BookingsPage() {
  const user = await requireUser();
  const archiveBeforeDate = addDays(parseDay(todayDate()), -2).toISOString().slice(0, 10);
  return <BookingList role={user.role} archiveBeforeDate={archiveBeforeDate} />;
}
