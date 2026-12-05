import { Suspense } from "react";
import ListSkeleton from "@/app/components/ListSkeleton";
import LoadError from "@/app/components/LoadError";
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

// Journal list; the hero lives in the layout so it isn't re-fetched here
export default async function JournalPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const initial = { filter: filterOf(sp.filter), q: (sp.q ?? "").slice(0, 80), page: Math.max(1, Number(sp.page) || 1) };
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Entries initial={initial} />
    </Suspense>
  );
}
