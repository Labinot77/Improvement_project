import { Suspense, cache } from "react";
import { addDays, format, parseISO } from "date-fns";
import { PAGE } from "@/constants/ui";
import LoadError from "@/app/components/LoadError";
import { userTodayFromDevice } from "@/lib/user/today";
import { getActiveWorkspace, getConfig, getTradeLites, getTrades } from "@/app/trading/store/main";
import { mondayOf, parsePeriod, periodDates, type Period, type PeriodParams } from "@/app/trading/data/period";
import { TradingApp } from "./components/TradingApp";
import { TradingPageSkeleton } from "./components/PageSkeleton";
import { Fresh } from "@/app/components/loading/Fresh";

export const metadata = { title: "Trading Journal · Life Tracker" };

/*
 * Trading journal for the active workspace: full trades for the chosen period, plus a light list
 * of every trade in it (lifetime stats, trade-number spans, month comparison). Everything else is
 * calculated on the page. Nothing from another workspace is ever loaded here.
 *
 * Streams in two steps. First the workspace and its trade properties: the header, workspace
 * switcher and period bar appear and work. Then the trades: the numbers, charts and list replace
 * their placeholders. All loads are cached per request, and the trades start loading as soon as
 * the workspace is known (not after the first step has rendered).
 */
const loadWorkspace = cache(() => getActiveWorkspace());
const loadConfig = cache(async () => getConfig((await loadWorkspace()).active));
const loadTrades = cache(async (from: string | null, to: string | null) => getTrades((await loadWorkspace()).active.id, from, to));
const loadLifetime = cache(async () => getTradeLites((await loadWorkspace()).active.id));

const message = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong.");

/** Awaits the loads; a failure becomes the message shown in place of the page */
async function settle<T>(p: Promise<T>): Promise<{ ok: T } | { error: string }> {
  try {
    return { ok: await p };
  } catch (err) {
    return { error: message(err) };
  }
}

async function Trades({ period, today, from, to }: { period: Period; today: string; from: string | null; to: string | null }) {
  const r = await settle(Promise.all([loadWorkspace(), loadConfig(), loadTrades(from, to), loadLifetime()]));
  if ("error" in r) return <LoadError what="trades" error={r.error} />;
  const [{ workspaces }, config, trades, lifetime] = r.ok;
  return <TradingApp key={config.workspace.id} period={period} today={today} trades={trades} lifetime={lifetime} config={config} workspaces={workspaces} />;
}

async function Workspace({ period, today, from, to }: { period: Period; today: string; from: string | null; to: string | null }) {
  const r = await settle(Promise.all([loadWorkspace(), loadConfig()]));
  if ("error" in r) return <LoadError what="trades" error={r.error} />;
  const [{ workspaces }, config] = r.ok;
  return (
    <Suspense fallback={<TradingApp key={config.workspace.id} pending period={period} today={today} trades={[]} lifetime={[]} config={config} workspaces={workspaces} />}>
      <Trades period={period} today={today} from={from} to={to} />
    </Suspense>
  );
}

export default async function TradingPage({ searchParams }: { searchParams: Promise<PeriodParams> }) {
  const today = await userTodayFromDevice();
  const period = parsePeriod(await searchParams, today);
  // A single day loads its whole week, for the day-by-day list beside the curve
  const { from, to } = period.kind === "day" ? { from: mondayOf(period.day), to: format(addDays(parseISO(mondayOf(period.day)), 6), "yyyy-MM-dd") } : periodDates(period);

  // Start every load now, so the trades are on their way while the first step renders
  // (errors surface where each one is awaited)
  for (const p of [loadConfig(), loadTrades(from, to), loadLifetime()]) p.catch(() => {});

  return (
    <div className={PAGE}>
      <Suspense fallback={<TradingPageSkeleton />}>
        <Workspace period={period} today={today} from={from} to={to} />
      </Suspense>
      <Fresh />
    </div>
  );
}
