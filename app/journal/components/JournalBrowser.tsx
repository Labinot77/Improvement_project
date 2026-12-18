"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import { CARD } from "@/constants/ui";
import { FILTERS, formatDay, matchesJournalFilter, wordCount } from "@/constants/journal";
import { today as todayISO } from "@/lib/mics/date";
import { replaceQuery } from "@/lib/urlState";
import { matchesSearch } from "@/app/components/LocalSearch";
import { FilterBar } from "@/app/components/FilterBar/FilterBar";
import { PreviewCard, PreviewGrid } from "@/app/components/PreviewCard";
import Pager from "@/app/components/Pager";
import { loadOlderEntries } from "@/app/journal/actions/main";
import type { JournalEntry, JournalFilter } from "@/types/journal";
import { MoodChip } from "./MoodChips";
import { useJournalModals } from "./useJournalModals";

const PAGE_SIZE = 12;

export type JournalView = { filter: JournalFilter; q: string; page: number };

/*
 * The journal list. Entries arrive once from the server (newest first); filtering, search and
 * paging then run on them right here, so they update as you tap and type, with no request.
 * Saving or deleting an entry refreshes `entries` from the server and the view keeps its filters.
 * Journals longer than what's loaded up front get a "Load older entries" button.
 */
export function JournalBrowser({ entries, total, initial }: { entries: JournalEntry[]; total: number; initial: JournalView }) {
  const { openPreview } = useJournalModals();
  const [view, setView] = useState(initial);
  const [older, setOlder] = useState<JournalEntry[]>([]);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const q = useDeferredValue(view.q); // typing stays smooth on very long journals

  const all = useMemo(() => {
    if (!older.length) return entries;
    const seen = new Set(entries.map((e) => e.id));
    return [...entries, ...older.filter((e) => !seen.has(e.id))];
  }, [entries, older]);

  const today = todayISO();
  const searched = useMemo(() => all.filter((e) => matchesSearch(q, e.content, e.prompt)), [all, q]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, searched.filter((e) => matchesJournalFilter(e, f.key, today)).length])) as Record<JournalFilter, number>, [searched, today]);
  const results = useMemo(() => searched.filter((e) => matchesJournalFilter(e, view.filter, today)), [searched, view.filter, today]);
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(view.page, pages); // e.g. after deleting the last entry on a page
  const items = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Keep the address bar in step (refresh and Back keep your place), without a request.
  // Also re-applied when fresh data arrives: a server refresh resets the URL to the bare route.
  useEffect(() => replaceQuery({ filter: view.filter === "all" ? null : view.filter, q: view.q.trim(), page: page > 1 ? page : null }), [view.filter, view.q, page, entries]);

  const update = (patch: Partial<JournalView>) => setView((v) => ({ ...v, page: 1, ...patch }));
  function goTo(p: number) {
    setView((v) => ({ ...v, page: p }));
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: "start" });
  }

  async function loadOlder() {
    const oldest = all[all.length - 1]?.date;
    if (!oldest) return;
    setLoadingOlder(true);
    const res = await loadOlderEntries(oldest).catch(() => ({ error: "Couldn't reach the server.", entries: undefined }));
    setLoadingOlder(false);
    if (res.error || !res.entries) return void toast.error(res.error ?? "Couldn't load older entries.");
    setOlder((o) => [...o, ...res.entries!]);
  }

  return (
    <section className="scroll-mt-20 space-y-6" ref={top}>
      <FilterBar
        label="Filter entries"
        options={FILTERS.map((f) => ({ key: f.key, label: f.label, count: counts[f.key] }))}
        active={view.filter}
        onChange={(filter) => update({ filter })}
        search={{ value: view.q, onChange: (v) => update({ q: v }), placeholder: "Search your entries…" }}
        summary={
          <>
            {results.length} {results.length === 1 ? "entry" : "entries"}
            {pages > 1 && <> · page {page} of {pages}</>}
          </>
        }
        tags={[
          ...(view.filter !== "all" ? [{ key: "filter", label: FILTERS.find((f) => f.key === view.filter)?.label ?? view.filter, onRemove: () => update({ filter: "all" }) }] : []),
          ...(view.q.trim() ? [{ key: "q", label: `“${view.q.trim()}”`, onRemove: () => update({ q: "" }) }] : []),
        ]}
        onClear={() => update({ filter: "all", q: "" })}
      />

      {items.length === 0 ? (
        <div className={`${CARD} p-10 text-center`}>
          <p className="text-foreground/80">Nothing here.</p>
          <p className="mt-1 text-sm text-muted-foreground">{q.trim() ? "Try a different search." : view.filter === "all" ? "Write your first entry above." : "Try another filter."}</p>
        </div>
      ) : (
        <PreviewGrid>
          {items.map((e) => (
            <PreviewCard
              key={e.id}
              label={`Open entry for ${formatDay(e.date, true)}`}
              onOpen={() => openPreview(e, { onChanged: () => setOlder([]) })}
              header={
                <>
                  <span className="text-sm font-medium text-foreground">{formatDay(e.date)}</span>
                  <MoodChip mood={e.mood} />
                </>
              }
              lead={e.prompt || undefined}
              body={e.content}
              footer={<span>{wordCount(e.content)} words</span>}
            />
          ))}
        </PreviewGrid>
      )}

      <Pager page={page} pages={pages} onPage={goTo} />

      {all.length < total && (
        <div className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
          <p>
            Filters and search cover your latest {all.length.toLocaleString()} of {total.toLocaleString()} entries.
          </p>
          <button type="button" onClick={loadOlder} disabled={loadingOlder} className="h-9 rounded-lg border border-border px-4 font-medium text-foreground hover:bg-muted disabled:opacity-60">
            {loadingOlder ? "Loading…" : "Load older entries"}
          </button>
        </div>
      )}
    </section>
  );
}
