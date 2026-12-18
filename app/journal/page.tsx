import { Suspense } from "react";
import ListSkeleton from "@/app/components/ListSkeleton";
import { JournalFilterSkeleton } from "./components/FilterSkeleton";
import { JournalHero, JournalHeroPlaceholder } from "./components/Hero";
import LoadError from "@/app/components/LoadError";
import { Fresh } from "@/app/components/loading/Fresh";
import { isFilter } from "@/constants/journal";
import { getEntries } from "./store/main";
import { JournalBrowser } from "./components/JournalBrowser";

type Search = { filter?: string; q?: string; page?: string };

// Entries are loaded once; filters, search and pages then work in the browser (JournalBrowser)
async function Entries({ initial }: { initial: { filter: ReturnType<typeof filterOf>; q: string; page: number } }) {
  let data;
  try {
    data = await getEntries();
  } catch (err) {
    return <LoadError what="entries" error={err instanceof Error ? err.message : "Something went wrong."} />;
  }
  return <JournalBrowser entries={data.entries} total={data.total} initial={initial} />;
}

const filterOf = (v?: string) => (isFilter(v) ? v : "all");

// Journal: header (today's prompt, week, mood) and the entries, each streaming in behind its placeholder
export default async function JournalPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const initial = { filter: filterOf(sp.filter), q: (sp.q ?? "").slice(0, 80), page: Math.max(1, Number(sp.page) || 1) };
  return (
    <>
      <Suspense fallback={<JournalHeroPlaceholder />}>
        <JournalHero />
      </Suspense>
      <Suspense fallback={<ListSkeleton toolbar={<JournalFilterSkeleton />} />}>
        <Entries initial={initial} />
      </Suspense>
      <Fresh />
    </>
  );
}
