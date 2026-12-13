import { Suspense } from "react";
import PageHeader from "@/app/components/PageHeader";
import { getSleepEntries } from "@/app/sleep/store/main";
import { formatDuration, recentNights, sleepStats, usualTimes } from "@/app/sleep/data/main";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { CARD } from "@/constants/ui";
import { LastNight } from "./LastNight";
import { RecentNights } from "./RecentNights";
import { SleepChart } from "./SleepChart";
import LoadError from "@/app/components/LoadError";
import { SleepBodySkeleton } from "./PageSkeleton";
import { userTodayFromDevice } from "@/lib/user/today";

/**
 * Drawn by both the route's loading screen (`loading`) and the page (which streams the nights
 * in behind the same placeholder), so the page taking over changes nothing on screen.
 */
export function SleepView({ loading }: { loading?: boolean }) {
  return (
    <>
      <PageHeader title="Sleep" subtitle="Log each night and keep an eye on the rhythm." />
      {loading ? (
        <SleepBodySkeleton />
      ) : (
        <Suspense fallback={<SleepBodySkeleton />}>
          <Body />
        </Suspense>
      )}
    </>
  );
}

async function Body() {
  const { entries, error } = await getSleepEntries(30);
  const todayStr = await userTodayFromDevice();
  const now = new Date(`${todayStr}T12:00:00`); // your today, not the server's (UTC)
  const s = sleepStats(entries, now);
  const usual = usualTimes(entries);
  const lastNight = entries.find((e) => e.date === todayStr) ?? null;

  const stats = [
    {
      label: "7-day average",
      value: s.nightsThisWeek ? formatDuration(s.weekAvg) : "—",
      hint: s.nightsThisWeek ? `${s.nightsThisWeek} of 7 nights logged` : "No nights this week",
    },
    {
      label: "Usual sleep",
      value: s.avgBedtime ? (
        <>
          {s.avgBedtime} <span className="whitespace-nowrap"><span className="text-muted-foreground/75">→</span> {s.avgWake}</span>
        </>
      ) : (
        "—"
      ),
      hint: "Average bed and wake time",
    },
    {
      label: `${TARGET_HOURS}h or more`,
      value: s.recentCount ? `${s.onTarget} / ${s.recentCount}` : "—",
      hint: "Nights on target, last two weeks",
    },
  ];

  return (
    <>
      {error && <LoadError what="nights" error={error} />}

      <div className="reveal grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-6">
          <LastNight entry={lastNight} usual={usual} />

          <div className={`${CARD} grid grid-cols-3 divide-x divide-border`}>
        {stats.map((st) => (
          <div key={st.label} className="p-4 sm:p-6">
            <p className="text-xs text-muted-foreground sm:text-sm">{st.label}</p>
            <p className="mt-1 text-lg font-semibold leading-tight tabular-nums sm:text-2xl">{st.value}</p>
            <p className="mt-1 hidden text-xs text-muted-foreground/75 sm:block">{st.hint}</p>
          </div>
        ))}
          </div>

          <SleepChart entries={entries} />
        </div>

        <RecentNights nights={recentNights(entries, 14, now)} usual={usual} />
      </div>
    </>
  );
}
