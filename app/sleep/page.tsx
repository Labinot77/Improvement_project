import PageHeader from "@/app/components/PageHeader";
import { getSleepEntries } from "@/app/sleep/store/main";
import { formatDuration, recentNights, sleepStats, usualTimes } from "@/app/sleep/data/main";
import { TARGET_HOURS } from "@/constants/sleep/main";
import { CARD } from "@/constants/ui";
import { today } from "@/lib/mics/date";
import { LastNight } from "./components/LastNight";
import { RecentNights } from "./components/RecentNights";

// Sleep page: log last night, a few numbers, and the last two weeks
export default async function SleepPage() {
  const { entries, error } = await getSleepEntries(30);
  const s = sleepStats(entries);
  const usual = usualTimes(entries);
  const lastNight = entries.find((e) => e.date === today()) ?? null;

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
          {s.avgBedtime} <span className="whitespace-nowrap"><span className="text-zinc-600">→</span> {s.avgWake}</span>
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
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-8 sm:py-10">
      <PageHeader
        eyebrow="Recovery"
        eyebrowClass="text-[#8b9cf7]"
        title="Sleep"
        subtitle="Log each night and keep an eye on the rhythm."
      />

      {error && (
        <p className="rounded-2xl border border-red-500/20 bg-red-500/10 px-5 py-4 text-red-300">
          Couldn&apos;t load your nights: {error}
        </p>
      )}

      <LastNight entry={lastNight} usual={usual} />

      <div className={`${CARD} grid grid-cols-3 divide-x divide-white/[0.06]`}>
        {stats.map((st) => (
          <div key={st.label} className="p-4 sm:p-6">
            <p className="text-xs text-zinc-500 sm:text-sm">{st.label}</p>
            <p className="mt-1 text-lg font-semibold leading-tight tabular-nums sm:text-2xl">{st.value}</p>
            <p className="mt-1 hidden text-xs text-zinc-600 sm:block">{st.hint}</p>
          </div>
        ))}
      </div>

      <RecentNights nights={recentNights(entries)} usual={usual} />
    </div>
  );
}
