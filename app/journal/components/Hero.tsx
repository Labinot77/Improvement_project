import { Flame } from "lucide-react";
import PageHeader from "@/app/components/PageHeader";
import { CARD } from "@/constants/ui";
import { moodOf, promptForDate, streak, todayISO, weekDays, weekdayShort } from "@/constants/journal";
import { getEntriesBetween, getJournalMeta } from "../store/main";
import { JournalButton } from "./Button";
import { MoodChart } from "./MoodChart";
import HeaderStat from "@/app/components/HeaderStat";

// Header, today's prompt, this week and the mood chart (not re-fetched on page changes)
export async function JournalHero() {
  const today = todayISO();
  const week = weekDays();
  const [meta, weekEntries] = await Promise.all([getJournalMeta(), getEntriesBetween(week[0], week[6])]);
  const byDate = new Map(weekEntries.map((e) => [e.date, e]));
  const todayEntry = byDate.get(today);
  const run = streak(meta.recent.map((e) => e.date));

  return (
    <>
      <PageHeader
        title="Journal"
        subtitle="A few honest lines a day. Patterns show up faster than you think."
        aside={<HeaderStat icon={<Flame />} value={`${run} day streak`} hint={`${meta.total} entries in total`} />}
      />

      {/* Prompt + week/mood */}
      <section className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className={`${CARD} relative flex flex-col justify-between overflow-hidden p-6 sm:p-8`}>
          <div className="relative">
            <p className="text-sm text-muted-foreground">Today&apos;s prompt</p>
            <p className="mt-3 font-serif text-2xl leading-snug text-foreground sm:text-[28px]">“{promptForDate(today)}”</p>
          </div>
          <div className="relative mt-8">
            <JournalButton
              entry={todayEntry}
              date={today}
              className="inline-flex h-9 items-center rounded-lg bg-foreground px-4 text-sm font-medium text-background transition hover:opacity-90 active:scale-[0.98]"
            >
              {todayEntry ? "Open today's entry" : "Write today's entry"}
            </JournalButton>
          </div>
        </div>

        <div className={`${CARD} p-6`}>
          <p className="text-sm font-medium text-foreground">This week</p>
          <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
            {week.map((d) => {
              const e = byDate.get(d);
              const future = d > today;
              const cls = `flex flex-col items-center gap-0.5 rounded-xl py-2.5 text-xs transition ${
                e ? "bg-primary/15 text-brand" : "bg-foreground/[0.03] text-muted-foreground"
              } ${d === today ? "ring-1 ring-primary/60" : ""}`;
              const inner = (
                <>
                  <span>{weekdayShort(d)}</span>
                  <span className="text-base">{e ? moodOf(e.mood).emoji : Number(d.slice(8))}</span>
                </>
              );
              return future ? (
                <div key={d} className={`${cls} opacity-40`}>
                  {inner}
                </div>
              ) : (
                <JournalButton key={d} entry={e} date={d} className={`${cls} hover:bg-primary/25`}>
                  {inner}
                </JournalButton>
              );
            })}
          </div>
          <p className="mt-6 text-sm font-medium text-foreground">Mood · last 90 days</p>
          <MoodChart rows={meta.recent} />
        </div>
      </section>

    </>
  );
}
