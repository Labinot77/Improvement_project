import { Suspense } from "react";
import ListSkeleton from "@/app/components/ListSkeleton";
import { LessonsFilterSkeleton } from "./components/FilterSkeleton";
import { LessonsHero, LessonsHeroPlaceholder } from "./components/Hero";
import LoadError from "@/app/components/LoadError";
import { Fresh } from "@/app/components/loading/Fresh";
import { ALL_CATEGORIES } from "./constants/Main";
import { LessonsBrowser, type LessonsView } from "./components/LessonsBrowser";
import { getLessons } from "./store/main";

type Search = { category?: string; q?: string; page?: string };

// Lessons are loaded once; category, search and pages then work in the browser (LessonsBrowser)
async function Results({ initial }: { initial: LessonsView }) {
  let data;
  try {
    data = await getLessons();
  } catch (err) {
    return <LoadError what="lessons" error={err instanceof Error ? err.message : "Something went wrong."} />;
  }
  return <LessonsBrowser lessons={data.lessons} total={data.total} initial={initial} />;
}

// Lessons: header (reflection prompt, totals) and the list, each streaming in behind its placeholder
export default async function LessonsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const category = (ALL_CATEGORIES as readonly string[]).includes(sp.category ?? "") ? (sp.category as string) : "All";
  const initial = { category, q: (sp.q ?? "").slice(0, 80), page: Math.max(1, Number(sp.page) || 1) };
  return (
    <>
      <Suspense fallback={<LessonsHeroPlaceholder />}>
        <LessonsHero />
      </Suspense>
      <Suspense fallback={<ListSkeleton toolbar={<LessonsFilterSkeleton />} />}>
        <Results initial={initial} />
      </Suspense>
      <Fresh />
    </>
  );
}
