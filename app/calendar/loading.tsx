import { PAGE } from "@/constants/ui";
import { emptyCalendar, rangeFor } from "@/app/calendar/data/main";
import { today as todayISO } from "@/lib/mics/date";
import { CalendarApp } from "./components/CalendarApp";

// Shown the moment you open the Calendar: the real calendar (this month, toolbar, side panel)
// without its items, exactly what the page itself shows until the items stream in
export default function CalendarLoading() {
  const today = todayISO();
  const { from, to } = rangeFor(today);
  return (
    <div className={PAGE}>
      <CalendarApp data={emptyCalendar(from, to)} pending initialView="month" initialDate={today} today={today} />
    </div>
  );
}
