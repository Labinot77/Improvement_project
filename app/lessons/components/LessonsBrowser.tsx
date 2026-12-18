"use client";

import { useDeferredValue, useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "@/lib/toast";
import { useModal } from "@/providers/Modalprovider";
import { syncFailed } from "@/lib/syncError";
import { keepScroll } from "@/lib/keepScroll";
import { replaceQuery } from "@/lib/urlState";
import { matchesSearch } from "@/app/components/LocalSearch";
import { FilterBar } from "@/app/components/FilterBar/FilterBar";
import { PreviewCard, PreviewGrid } from "@/app/components/PreviewCard";
import Pager from "@/app/components/Pager";
import { ALL_CATEGORIES, CATEGORY_META, IMPACT_META } from "@/app/lessons/constants/Main";
import { loadMoreLessons, removeLesson, saveLesson } from "@/app/lessons/actions/main";
import type { Lesson } from "@/types/lessons";
import type { LessonFormValues } from "./Form_modal";
import { orThrow } from "@/lib/orThrow";

const PAGE_SIZE = 12;

export type LessonsView = { category: string; q: string; page: number };

const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/*
 * The lessons list: same cards and behaviour as the journal. Lessons arrive once from the server;
 * category, search and paging run on them here (instant, no request). Tapping a card opens the
 * lesson drawer, which holds Edit and Delete. Deleting hides the card right away and puts it
 * back if the server refuses.
 */
export function LessonsBrowser({ lessons, total, initial }: { lessons: Lesson[]; total: number; initial: LessonsView }) {
  const { open } = useModal();
  const [view, setView] = useState(initial);
  const [more, setMore] = useState<Lesson[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [, startTransition] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  const q = useDeferredValue(view.q);

  const loaded = useMemo(() => {
    if (!more.length) return lessons;
    const seen = new Set(lessons.map((l) => l.id));
    return [...lessons, ...more.filter((l) => !seen.has(l.id))];
  }, [lessons, more]);
  const [all, hide] = useOptimistic(loaded, (state: Lesson[], id: string) => state.filter((l) => l.id !== id));

  const searched = useMemo(() => all.filter((l) => matchesSearch(q, l.title, l.body)), [all, q]);
  const counts = useMemo(() => {
    const c: Record<string, number> = { All: searched.length };
    for (const l of searched) c[l.category] = (c[l.category] ?? 0) + 1;
    return c;
  }, [searched]);
  const results = useMemo(() => (view.category === "All" ? searched : searched.filter((l) => l.category === view.category)), [searched, view.category]);
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(view.page, pages);
  const items = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => replaceQuery({ category: view.category === "All" ? null : view.category, q: view.q.trim(), page: page > 1 ? page : null }), [view.category, view.q, page, lessons]);

  const update = (patch: Partial<LessonsView>) => setView((v) => ({ ...v, page: 1, ...patch }));
  function goTo(p: number) {
    setView((v) => ({ ...v, page: p }));
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: "start" });
  }

  // Hide right away, then delete on the server (the card comes back if that fails)
  function deleteLesson(id: string) {
    startTransition(async () => {
      hide(id);
      try {
        await keepScroll(() => orThrow(removeLesson(id)));
        setMore((m) => m.filter((l) => l.id !== id));
      } catch (err) {
        syncFailed("delete the lesson", () => deleteLesson(id), err);
      }
    });
  }
  async function updateLesson(id: string, values: LessonFormValues) {
    await keepScroll(() => orThrow(saveLesson(id, values)));
    setMore((m) => m.map((l) => (l.id === id ? { ...l, ...values } : l))); // extra (older) lessons aren't refreshed by the server
  }

  async function loadMore() {
    setLoadingMore(true);
    const res = await loadMoreLessons(loaded.length).catch(() => ({ error: "Couldn't reach the server.", lessons: undefined }));
    setLoadingMore(false);
    if (res.error || !res.lessons) return void toast.error(res.error ?? "Couldn't load more lessons.");
    setMore((m) => [...m, ...res.lessons!]);
  }

  const emptyText = q.trim() ? "No lessons match that search." : view.category !== "All" ? "No lessons in this category yet." : "No lessons yet. Add your first one.";

  return (
    <div className="scroll-mt-20 space-y-6" ref={top}>
      <FilterBar
        label="Filter lessons"
        options={ALL_CATEGORIES.map((c) => ({ key: c as string, label: c, count: counts[c] ?? 0 }))}
        active={view.category}
        onChange={(category) => update({ category })}
        search={{ value: view.q, onChange: (v) => update({ q: v }), placeholder: "Search lessons…" }}
        summary={
          <>
            {results.length} {results.length === 1 ? "lesson" : "lessons"}
            {pages > 1 && <> · page {page} of {pages}</>}
          </>
        }
        tags={[
          ...(view.category !== "All" ? [{ key: "category", label: view.category, onRemove: () => update({ category: "All" }) }] : []),
          ...(view.q.trim() ? [{ key: "q", label: `“${view.q.trim()}”`, onRemove: () => update({ q: "" }) }] : []),
        ]}
        onClear={() => update({ category: "All", q: "" })}
      />

      {items.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-6 py-12 text-center text-muted-foreground">{emptyText}</p>
      ) : (
        <PreviewGrid>
          {items.map((l) => (
            <PreviewCard
              key={l.id}
              label={`Open lesson: ${l.title}`}
              onOpen={() => open("lesson_preview", { lesson: l, onSave: updateLesson, onDelete: () => deleteLesson(l.id) })}
              header={
                <>
                  <span className="truncate rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-medium text-brand">
                    {CATEGORY_META[l.category]?.icon} {l.category}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{shortDate(l.date)}</span>
                </>
              }
              title={l.title}
              body={l.body}
              empty="No description added."
              footer={<span style={{ color: IMPACT_META[l.impact]?.color }}>{IMPACT_META[l.impact]?.label ?? l.impact} impact</span>}
            />
          ))}
        </PreviewGrid>
      )}

      <Pager page={page} pages={pages} onPage={goTo} />

      {loaded.length < total && (
        <div className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
          <p>
            Filters and search cover {loaded.length.toLocaleString()} of your {total.toLocaleString()} lessons.
          </p>
          <button type="button" onClick={loadMore} disabled={loadingMore} className="h-9 rounded-lg border border-border px-4 font-medium text-foreground hover:bg-muted disabled:opacity-60">
            {loadingMore ? "Loading…" : "Load more lessons"}
          </button>
        </div>
      )}
    </div>
  );
}

