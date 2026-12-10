import { PAGE } from "@/constants/ui";
import { QuickActions } from "./components/home/QuickActions";
import { StaggerGrid } from "./components/home/Stagger";
import {
  ActivityCardData,
  CardSkeleton,
  JournalCardData,
  LessonsCardData,
  MustDoCardData,
  RecipesCardData,
  ScoreCardData,
  SleepCardData,
  Stream,
  StreamedGreeting,
  StreamedInsights,
  TodayCardData,
} from "./components/home/Streamed";

// Overview: your day at a glance, one card per area, deeper insights one click away.
// Nothing here waits: the page shows at once and each card streams in when its data is ready
// (see components/home/Streamed.tsx).
export default function OverviewPage() {
  /*
    Phones: one column in priority order (today, activity, sleep, journal, then the rest).
    12 columns on wide screens (fluid: cards grow with the window):
    Today (5, two rows tall) | Sleep (4)           | Activity (3)
                             | Non-negotiables (4) | Day score (3)
    Recipes (5)              | Journal (4)         | Lessons (3)
  */
  const at = {
    today: "max-md:order-1 md:col-span-6 xl:col-span-5 xl:row-span-2",
    sleep: "max-md:order-3 md:col-span-6 lg:col-span-3 xl:col-span-4",
    activity: "max-md:order-2 md:col-span-3 xl:col-span-3",
    mustDo: "max-md:order-5 md:col-span-3 lg:col-span-3 xl:col-span-4",
    score: "max-md:order-6 md:col-span-3 xl:col-span-3",
    recipes: "max-md:order-7 md:col-span-6 xl:col-span-5",
    journal: "max-md:order-4 md:col-span-3 xl:col-span-4",
    lessons: "max-md:order-8 md:col-span-3 xl:col-span-3",
  };

  return (
    <div className={PAGE}>
      <StreamedGreeting />
      <QuickActions />

      <StaggerGrid className="grid grid-cols-1 gap-4 md:grid-cols-6 xl:grid-cols-12 xl:gap-5">
        <Stream fallback={<CardSkeleton tall className={at.today} />}>
          <TodayCardData className={at.today} />
        </Stream>
        <Stream fallback={<CardSkeleton className={at.sleep} />}>
          <SleepCardData className={at.sleep} />
        </Stream>
        <Stream fallback={<CardSkeleton className={at.activity} />}>
          <ActivityCardData className={at.activity} />
        </Stream>
        <Stream fallback={<CardSkeleton className={at.mustDo} />}>
          <MustDoCardData className={at.mustDo} />
        </Stream>
        <Stream fallback={<CardSkeleton className={at.score} />}>
          <ScoreCardData className={at.score} />
        </Stream>
        <Stream fallback={<CardSkeleton className={at.recipes} body="h-28" />}>
          <RecipesCardData className={at.recipes} />
        </Stream>
        <Stream fallback={<CardSkeleton className={at.journal} body="h-28" />}>
          <JournalCardData className={at.journal} />
        </Stream>
        <Stream fallback={<CardSkeleton className={at.lessons} body="h-28" />}>
          <LessonsCardData className={at.lessons} />
        </Stream>
      </StaggerGrid>

      {/* Secondary: the full analysis, collapsed by default */}
      <StreamedInsights />
    </div>
  );
}
