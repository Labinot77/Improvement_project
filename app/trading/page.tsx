import { addDays, format, parseISO } from "date-fns";
import { PAGE } from "@/constants/ui";
import LoadError from "@/app/components/LoadError";
import { today as todayISO } from "@/lib/mics/date";
import { getActiveWorkspace, getConfig, getTradeLites, getTrades } from "@/app/trading/store/main";
import { mondayOf, parsePeriod, periodDates, type PeriodParams } from "@/app/trading/data/period";
import { TradingApp } from "./components/TradingApp";

export const metadata = { title: "Trading Journal · Life Tracker" };

// Trading journal for the active workspace: full trades for the chosen period, plus a light list
// of every trade in it (lifetime stats, trade-number spans, month comparison). Everything else is
// calculated on the page. Nothing from another workspace is ever loaded here.
export default async function TradingPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  const today = todayISO();
  const period = parsePeriod(await searchParams, today);

  let data;
  try {
    // A single day loads its whole week, for the day-by-day list beside the curve
    const { from, to } = period.kind === "day" ? { from: mondayOf(period.day), to: format(addDays(parseISO(mondayOf(period.day)), 6), "yyyy-MM-dd") } : periodDates(period);
    const { active, workspaces } = await getActiveWorkspace();
    const [trades, lifetime, config] = await Promise.all([getTrades(active.id, from, to), getTradeLites(active.id), getConfig(active)]);
    data = { trades, lifetime, config, workspaces };
  } catch (err) {
    data = { error: err instanceof Error ? err.message : "Something went wrong." };
  }

  return (
    <div className={PAGE}>
      {"error" in data ? <LoadError what="trades" error={data.error} /> : <TradingApp key={data.config.workspace.id} period={period} today={today} {...data} />}
    </div>
  );
}
