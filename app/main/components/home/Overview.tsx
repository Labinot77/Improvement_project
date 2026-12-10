import { Suspense, type ReactNode } from "react";
import { Greeting } from "./Greeting";
import { QuickActions } from "./QuickActions";
import { StaggerGrid } from "./Stagger";
import { ActivityCardData, InsightsPlaceholder, JournalCardData, LessonsCardData, MustDoCardData, RecipesCardData, ScoreCardData, SleepCardData, StreamedGreeting, StreamedInsights, TodayCardData } from "./Streamed";
import { ActivityPlaceholder, JournalPlaceholder, LessonsPlaceholder, MustDoPlaceholder, RecipesPlaceholder, ScorePlaceholder, SleepPlaceholder, TodayPlaceholder } from "./Placeholders";

/*
 * The Overview page, drawn by both the route's loading screen (`loading`: placeholders only) and
 * the page itself (each card streams in behind the same placeholder). One component for both, so
 * when the page takes over from the loading screen nothing changes on screen; cards then fill in
 * where they already stand.
 *
 *   Phones: one column in priority order (today, activity, sleep, journal, then the rest).
 *   12 columns on wide screens (fluid: cards grow with the window):
 *   Today (5, two rows tall) | Sleep (4)           | Activity (3)
 *                            | Non-negotiables (4) | Day score (3)
 *   Recipes (5)              | Journal (4)         | Lessons (3)
 */
const AT = {
  today: "max-md:order-1 md:col-span-6 xl:col-span-5 xl:row-span-2",
  sleep: "max-md:order-3 md:col-span-6 lg:col-span-3 xl:col-span-4",
  activity: "max-md:order-2 md:col-span-3 xl:col-span-3",
  mustDo: "max-md:order-5 md:col-span-3 lg:col-span-3 xl:col-span-4",
  score: "max-md:order-6 md:col-span-3 xl:col-span-3",
  recipes: "max-md:order-7 md:col-span-6 xl:col-span-5",
  journal: "max-md:order-4 md:col-span-3 xl:col-span-4",
  lessons: "max-md:order-8 md:col-span-3 xl:col-span-3",
};

export function Overview({ loading }: { loading?: boolean }) {
  // While loading, the placeholder; on the page, the card streaming in behind that placeholder
  const card = (placeholder: ReactNode, loaded: ReactNode) => (loading ? placeholder : <Suspense fallback={placeholder}>{loaded}</Suspense>);

  return (
    <>
      {loading ? <Greeting /> : <StreamedGreeting />}
      <QuickActions />

      <StaggerGrid className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12 xl:gap-5">
        {card(<TodayPlaceholder className={AT.today} />, <TodayCardData className={AT.today} />)}
        {card(<SleepPlaceholder className={AT.sleep} />, <SleepCardData className={AT.sleep} />)}
        {card(<ActivityPlaceholder className={AT.activity} />, <ActivityCardData className={AT.activity} />)}
        {card(<MustDoPlaceholder className={AT.mustDo} />, <MustDoCardData className={AT.mustDo} />)}
        {card(<ScorePlaceholder className={AT.score} />, <ScoreCardData className={AT.score} />)}
        {card(<RecipesPlaceholder className={AT.recipes} />, <RecipesCardData className={AT.recipes} />)}
        {card(<JournalPlaceholder className={AT.journal} />, <JournalCardData className={AT.journal} />)}
        {card(<LessonsPlaceholder className={AT.lessons} />, <LessonsCardData className={AT.lessons} />)}
      </StaggerGrid>

      {/* Secondary: the full analysis, collapsed by default */}
      {loading ? <InsightsPlaceholder /> : <StreamedInsights />}
    </>
  );
}
