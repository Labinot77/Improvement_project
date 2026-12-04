import { format, parseISO, subMonths } from "date-fns";
import { PAGE } from "@/constants/ui";
import LoadError from "@/app/components/LoadError";
import { today as todayISO } from "@/lib/mics/date";
import { getFirstTradeDate, getOptions, getTradeLites, getTrades } from "@/app/trading/store/main";
import { TradingApp, type Period } from "./components/TradingApp";

export const metadata = { title: "Trading Journal · Life Tracker" };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

// Trading journal: trades for the chosen period (month by default), stats calculated on the page
export default async function TradingPage({ searchParams }: { searchParams: Promise<{ month?: string; year?: string; all?: string }> }) {
  const sp = await searchParams;
  const today = todayISO();
  const thisMonth = today.slice(0, 7);
  const year = Number(sp.year);
  const period: Period = sp.all ? { kind: "all" } : year >= 1990 && year <= 2200 ? { kind: "year", year } : { kind: "month", month: sp.month && MONTH.test(sp.month) ? sp.month : thisMonth };

  let data;
  try {
    const first = await getFirstTradeDate();
    const range =
      period.kind === "month"
        ? { from: `${period.month}-01`, to: format(new Date(Number(period.month.slice(0, 4)), Number(period.month.slice(5)), 0), "yyyy-MM-dd") }
        : period.kind === "year"
          ? { from: `${period.year}-01-01`, to: `${period.year}-12-31` }
          : { from: null, to: null };

    // Months to compare: the 12 up to the chosen month, the chosen year, or everything (last 5 years at most)
    const compareTo = period.kind === "month" ? period.month : period.kind === "year" ? `${period.year}-12` : thisMonth;
    const compareFrom =
      period.kind === "month"
        ? format(subMonths(parseISO(`${period.month}-01`), 11), "yyyy-MM")
        : period.kind === "year"
          ? `${period.year}-01`
          : [first?.slice(0, 7) ?? thisMonth, format(subMonths(parseISO(`${thisMonth}-01`), 59), "yyyy-MM")].sort().at(-1)!;

    const [trades, lites, options] = await Promise.all([
      getTrades(range.from, range.to),
      period.kind === "all" ? Promise.resolve(null) : getTradeLites(`${compareFrom}-01`, format(new Date(Number(compareTo.slice(0, 4)), Number(compareTo.slice(5)), 0), "yyyy-MM-dd")),
      getOptions(),
    ]);

    data = { trades, compare: { from: compareFrom, to: compareTo, trades: lites ?? trades }, options, hasAny: !!first };
  } catch (err) {
    data = { error: err instanceof Error ? err.message : "Something went wrong." };
  }

  return (
    <div className={PAGE}>
      {"error" in data ? <LoadError what="trades" error={data.error} /> : <TradingApp period={period} today={today} {...data} />}
    </div>
  );
}
