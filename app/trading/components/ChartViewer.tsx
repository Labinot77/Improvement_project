"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, ImageOff, LayoutGrid, Maximize2, PanelRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { OUTCOME_META, SIDE_META, fmtR } from "@/constants/trading";
import { toDate } from "@/app/calendar/data/main";
import type { Trade } from "@/types/trading";

/*
 * Multi-timeframe chart review.
 *
 *   In the trade drawer: <ChartStrip> shows the charts as thumbnails (4H → 15M → 1M, top-down).
 *   Tap one and <ChartViewer> opens on it, full screen, on a dark "terminal" canvas:
 *
 *   Desktop
 *     Focus  one chart large, the other timeframes stacked in a rail on the right (tap to swap),
 *            the trade's result and notes under them. Click the big chart to see it at full size
 *            and scroll around it.
 *     Grid   every timeframe at once: higher timeframes side by side on top, the entry (1M) chart
 *            full width below.
 *   Phone    Grid (the default there): all timeframes stacked to fill the screen; or swipe
 *            between them one per screen, with the trade's numbers and notes below.
 *
 *   Keys: 1–3 jump to a timeframe, ← → step, G switches Focus/Grid, Z zooms, Esc steps back/closes.
 *
 * TradingView snapshot links (tradingview.com/x/<id>/) are shown as their image; a direct image
 * link as is; anything else (or a snapshot that won't load) stays a link to open.
 */

export type ChartFrame = { label: "4H" | "15M" | "1M"; url: string };

/** A trade's charts, higher timeframe first */
export function tradeCharts(t: Pick<Trade, "chart1m" | "chart15m" | "chart4h">): ChartFrame[] {
  const all: [ChartFrame["label"], string | null][] = [
    ["4H", t.chart4h],
    ["15M", t.chart15m],
    ["1M", t.chart1m],
  ];
  return all.filter(([, u]) => !!u?.trim()).map(([label, url]) => ({ label, url: url!.trim() }));
}

/** The picture to show for a chart link, or null if it isn't one we can show */
export function chartImage(url: string): string | null {
  const tv = url.match(/^https?:\/\/(?:[a-z]+\.)?tradingview\.com\/x\/([A-Za-z0-9]+)\/?/i);
  if (tv) return `https://s3.tradingview.com/snapshots/${tv[1][0].toLowerCase()}/${tv[1]}.png`;
  if (/^https:\/\/s3\.tradingview\.com\/snapshots\//i.test(url)) return url;
  if (/^https?:\/\/\S+\.(png|jpe?g|webp|gif)(\?\S*)?$/i.test(url)) return url;
  return null;
}

/* -------------------------------------------------------------------------- */
/*  One chart picture: skeleton while loading, a link if it can't be shown    */
/* -------------------------------------------------------------------------- */

function ChartImage({ frame, fit = "contain" }: { frame: ChartFrame; fit?: "contain" | "cover" | "natural" }) {
  const src = chartImage(frame.url);
  const [state, setState] = useState<"loading" | "ready" | "failed">(src ? "loading" : "failed");
  if (state === "failed")
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3 text-center text-xs text-white/55">
        <ImageOff className="size-4" />
        <span>{src ? "Snapshot didn't load" : "Not an image link"}</span>
        <a href={frame.url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 font-medium text-white/85 hover:text-white">
          Open <ExternalLink className="size-3" />
        </a>
      </div>
    );
  return (
    <>
      {state === "loading" && <span aria-hidden className="absolute inset-0 animate-pulse bg-white/[0.06]" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- remote snapshot, shown as is */}
      <img
        src={src!}
        alt={`${frame.label} chart`}
        draggable={false}
        referrerPolicy="no-referrer"
        onLoad={() => setState("ready")}
        onError={() => setState("failed")}
        className={cn(
          "select-none transition-opacity duration-300",
          state === "ready" ? "opacity-100" : "opacity-0",
          fit === "natural" ? "max-w-none" : cn("absolute inset-0 size-full", fit === "cover" ? "object-cover object-right" : "object-contain"),
        )}
      />
    </>
  );
}

/** Timeframe badge laid over a chart */
function Badge({ label, className }: { label: string; className?: string }) {
  return <span className={cn("pointer-events-none rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-white ring-1 ring-white/15 backdrop-blur-sm", className)}>{label}</span>;
}

/* -------------------------------------------------------------------------- */
/*  In the trade drawer: thumbnails that open the viewer                      */
/* -------------------------------------------------------------------------- */

export function ChartStrip({ trade }: { trade: Trade }) {
  const charts = tradeCharts(trade);
  const [start, setStart] = useState<number | null>(null);
  if (!charts.length) return null;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-2xs font-medium uppercase tracking-wide text-muted-foreground">Charts</span>
        <button type="button" onClick={() => setStart(0)} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-brand hover:bg-muted">
          <Maximize2 className="size-3.5" /> Review{charts.length > 1 ? " all" : ""}
        </button>
      </div>
      <div className={cn("grid gap-2", charts.length === 1 ? "grid-cols-1" : charts.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
        {charts.map((c, i) => (
          <button
            key={c.label}
            type="button"
            onClick={() => setStart(i)}
            aria-label={`Open the ${c.label} chart`}
            className="group relative aspect-[16/10] overflow-hidden rounded-lg bg-[#0d1110] ring-1 ring-border transition hover:ring-2 hover:ring-[var(--trade-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--trade-accent)]"
          >
            <ChartImage frame={c} fit="cover" />
            <Badge label={c.label} className="absolute left-1.5 top-1.5" />
            <span aria-hidden className="absolute inset-0 grid place-items-center text-white opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100">
              <Maximize2 className="size-4" />
            </span>
          </button>
        ))}
      </div>
      {start != null && <ChartViewer charts={charts} trade={trade} start={start} onClose={() => setStart(null)} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Full screen viewer                                                        */
/* -------------------------------------------------------------------------- */

type Layout = "focus" | "grid";
const wideQuery = "(min-width: 900px)";
// Remembered per kind of screen: desktop starts on Focus, phones on Grid (everything at once)
const layoutKey = (wide: boolean) => `trading.charts.view.${wide ? "wide" : "phone"}`;

function readLayout(): Layout {
  const wide = window.matchMedia(wideQuery).matches;
  try {
    const saved = localStorage.getItem(layoutKey(wide));
    if (saved === "grid" || saved === "focus") return saved;
  } catch {}
  return wide ? "focus" : "grid";
}

function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(wideQuery);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(wideQuery).matches,
    () => true,
  );
}

const SEG = "inline-flex h-7 items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors";
const segOn = (on: boolean) => (on ? "bg-white/15 text-white" : "text-white/55 hover:text-white");
const OVER = "grid size-8 place-items-center rounded-md bg-black/55 text-white/80 ring-1 ring-white/15 backdrop-blur-sm hover:text-white";

export function ChartViewer({ charts, trade, start = 0, onClose }: { charts: ChartFrame[]; trade?: Trade; start?: number; onClose: () => void }) {
  const wide = useWide();
  const [layout, setLayoutState] = useState<Layout>(readLayout);
  const [active, setActive] = useState(Math.min(start, charts.length - 1));
  const [zoomed, setZoomed] = useState(false);
  const swipe = useRef<HTMLDivElement>(null);
  const grid = layout === "grid" && charts.length > 1;

  const setLayout = useCallback((l: Layout) => {
    setLayoutState(l);
    setZoomed(false);
    try {
      localStorage.setItem(layoutKey(window.matchMedia(wideQuery).matches), l);
    } catch {}
  }, []);

  const go = useCallback(
    (i: number) => {
      const n = (i + charts.length) % charts.length;
      setActive(n);
      setZoomed(false);
      // Phone: bring that timeframe's page into view
      const el = swipe.current?.children[n] as HTMLElement | undefined;
      el?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    },
    [charts.length],
  );

  const pick = (i: number) => {
    if (grid) setLayout("focus");
    go(i);
  };

  // Keys are handled here first (capture), so Esc never also closes the drawer underneath
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const k = e.key.toLowerCase();
      if (k === "escape") {
        e.preventDefault();
        e.stopPropagation();
        if (zoomed) setZoomed(false);
        else onClose();
      } else if (k === "arrowright" || k === "arrowleft") {
        e.preventDefault();
        e.stopPropagation();
        if (grid) setLayout("focus");
        go(active + (k === "arrowright" ? 1 : -1));
      } else if (/^[1-3]$/.test(k) && Number(k) <= charts.length) {
        if (grid) setLayout("focus");
        go(Number(k) - 1);
      } else if (k === "g" && charts.length > 1) setLayout(grid ? "focus" : "grid");
      else if (k === "z" && !grid && wide) setZoomed((z) => !z);
    }
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [active, charts.length, go, grid, onClose, setLayout, wide, zoomed]);

  // Phone: the swiper starts on the chosen timeframe
  useEffect(() => {
    const el = swipe.current;
    if (el) el.scrollLeft = active * el.clientWidth;
    // only when the swiper appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wide, grid]);

  // The page behind doesn't scroll while this is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const meta = trade ? OUTCOME_META[trade.outcome] : null;
  const date = trade ? toDate(trade.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";
  const frame = charts[active];
  const canZoom = !!chartImage(frame.url);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={trade ? `Trade #${trade.seq} charts` : "Charts"}
      // Always dark: charts read best on a dark canvas, whatever the app theme.
      // An open drawer turns off pointer events on <body>, so this layer turns them back on.
      className="pointer-events-auto fixed inset-0 z-[80] flex flex-col bg-[#0a0d0c] pt-[env(safe-area-inset-top)] text-white [color-scheme:dark]"
      // React passes events from a portal up to whoever rendered it (a trade row, a drawer):
      // nothing in here should also count as a tap on those
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* ── Top bar ─────────────────────────────────────────── */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-white/10 px-3 sm:gap-3 sm:px-4">
        {trade && meta ? (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="font-mono text-lg font-semibold tabular-nums">#{trade.seq}</span>
            <span className="shrink-0 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums" style={{ background: `color-mix(in oklab, ${meta.color} 22%, transparent)`, color: meta.color }}>
              {fmtR(trade.resultR)}
            </span>
            <span className="hidden truncate text-sm text-white/55 md:inline">
              {date}
              {trade.side ? ` · ${SIDE_META[trade.side].label}` : ""}
            </span>
          </div>
        ) : (
          <span className="flex-1 text-sm font-medium">Charts</span>
        )}

        {/* Timeframes */}
        <nav aria-label="Timeframe" className="flex rounded-lg bg-white/[0.06] p-0.5">
          {charts.map((c, i) => (
            <button key={c.label} type="button" aria-pressed={!grid && active === i} onClick={() => pick(i)} className={cn(SEG, "px-2 font-mono sm:px-2.5", segOn(!grid && active === i))}>
              {c.label}
            </button>
          ))}
        </nav>

        {charts.length > 1 && (
          <div role="radiogroup" aria-label="Layout" className="flex rounded-lg bg-white/[0.06] p-0.5">
            <button type="button" role="radio" aria-checked={!grid} aria-label="One at a time" title="One at a time (G)" onClick={() => setLayout("focus")} className={cn(SEG, "px-2", segOn(!grid))}>
              <PanelRight className="size-4" />
            </button>
            <button type="button" role="radio" aria-checked={grid} aria-label="All together" title="All together (G)" onClick={() => setLayout("grid")} className={cn(SEG, "px-2", segOn(grid))}>
              <LayoutGrid className="size-4" />
            </button>
          </div>
        )}

        <button type="button" onClick={onClose} aria-label="Close charts" className="grid size-9 shrink-0 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white">
          <X className="size-5" />
        </button>
      </header>

      {/* ── Charts ──────────────────────────────────────────── */}
      {grid ? (
        // Everything at once. Desktop: higher timeframes on top, the entry chart full width below.
        <div
          className={cn(
            "min-h-0 flex-1 gap-2 p-2",
            wide ? cn("grid", charts.length === 3 ? "grid-cols-2 grid-rows-2" : "grid-cols-2") : "flex flex-col pb-[calc(0.5rem+env(safe-area-inset-bottom))]",
          )}
        >
          {charts.map((c, i) => (
            <button
              key={c.label}
              type="button"
              onClick={() => pick(i)}
              aria-label={`Focus the ${c.label} chart`}
              className={cn(
                "group relative min-h-0 overflow-hidden rounded-xl bg-black/40 ring-1 ring-white/10 transition hover:ring-white/30",
                // Phone: the timeframes share the screen height, so all of them are in view
                wide ? charts.length === 3 && i === 2 && "col-span-2" : "w-full flex-1",
              )}
            >
              <ChartImage frame={c} />
              <Badge label={c.label} className="absolute left-2 top-2" />
            </button>
          ))}
        </div>
      ) : wide ? (
        // Focus: one large, the rest in a rail with the trade's result and notes
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px] gap-2 p-2">
          <div className="relative min-h-0 overflow-hidden rounded-xl bg-black/40 ring-1 ring-white/10">
            {zoomed ? (
              <div className="absolute inset-0 overflow-auto">
                <button type="button" onClick={() => setZoomed(false)} aria-label="Fit to screen" className="relative block cursor-zoom-out">
                  <ChartImage key={`${frame.label}-full`} frame={frame} fit="natural" />
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => canZoom && setZoomed(true)} aria-label={canZoom ? "Show at full size" : frame.label} className={cn("absolute inset-0", canZoom && "cursor-zoom-in")}>
                <ChartImage key={frame.label} frame={frame} />
              </button>
            )}
            <Badge label={frame.label} className="absolute left-2.5 top-2.5 text-xs" />
            <div className="absolute right-2.5 top-2.5 flex gap-1.5">
              {canZoom && (
                <button type="button" onClick={() => setZoomed((z) => !z)} title={zoomed ? "Fit to screen (Z)" : "Full size (Z)"} aria-label={zoomed ? "Fit to screen" : "Full size"} className={OVER}>
                  {zoomed ? <ZoomOut className="size-4" /> : <ZoomIn className="size-4" />}
                </button>
              )}
              <a href={frame.url} target="_blank" rel="noopener noreferrer" title="Open on TradingView" aria-label={`Open the ${frame.label} chart on TradingView`} className={OVER}>
                <ExternalLink className="size-4" />
              </a>
            </div>
          </div>

          <aside className="flex min-h-0 flex-col gap-2 overflow-y-auto">
            {charts.map((c, i) =>
              i === active ? null : (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show the ${c.label} chart`}
                  className="group relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-black/40 ring-1 ring-white/10 transition hover:ring-white/35"
                >
                  <ChartImage frame={c} />
                  <Badge label={c.label} className="absolute left-2 top-2" />
                  <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/55 px-1 font-mono text-[10px] text-white/70 opacity-0 transition group-hover:opacity-100">{i + 1}</span>
                </button>
              ),
            )}
            {trade && <TradeNotes trade={trade} />}
            <p className="mt-auto px-1 pb-1 text-[11px] leading-relaxed text-white/35">
              <Kbd>1</Kbd>–<Kbd>{charts.length}</Kbd> timeframe · <Kbd>←</Kbd> <Kbd>→</Kbd> step · {charts.length > 1 && <><Kbd>G</Kbd> all together · </>}<Kbd>Z</Kbd> full size · <Kbd>Esc</Kbd> close
            </p>
          </aside>
        </div>
      ) : (
        // Phone: swipe between timeframes
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            ref={swipe}
            onScroll={(e) => {
              const el = e.currentTarget;
              const i = Math.round(el.scrollLeft / el.clientWidth);
              if (i !== active && i >= 0 && i < charts.length) setActive(i);
            }}
            className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {charts.map((c) => (
              <div key={c.label} className="relative h-full w-full shrink-0 snap-start snap-always p-2">
                <div className="relative size-full overflow-hidden rounded-xl bg-black/40 ring-1 ring-white/10">
                  <ChartImage frame={c} />
                  <Badge label={c.label} className="absolute left-2 top-2" />
                  <a href={c.url} target="_blank" rel="noopener noreferrer" aria-label={`Open the ${c.label} chart on TradingView`} className={cn(OVER, "absolute right-2 top-2")}>
                    <ExternalLink className="size-4" />
                  </a>
                </div>
              </div>
            ))}
          </div>
          {charts.length > 1 && (
            <div className="flex justify-center gap-1.5 py-1" aria-hidden>
              {charts.map((c, i) => (
                <span key={c.label} className={cn("h-1.5 rounded-full transition-all", i === active ? "w-5 bg-white" : "w-1.5 bg-white/30")} />
              ))}
            </div>
          )}
          {trade && (
            <div className="max-h-[30svh] shrink-0 overflow-y-auto px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
              <TradeNotes trade={trade} />
            </div>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-white/15 bg-white/5 px-1 font-mono text-[10px] text-white/60">{children}</kbd>;
}

/** The trade's numbers and notes, next to the charts */
function TradeNotes({ trade }: { trade: Trade }) {
  const meta = OUTCOME_META[trade.outcome];
  const rows: [string, string][] = [["Result", `${meta.label} · ${fmtR(trade.resultR)}`]];
  if (trade.expectedR != null) rows.push(["Expected", fmtR(trade.expectedR)]);
  if (trade.side) rows.push(["Side", SIDE_META[trade.side].label]);
  if (trade.stopLoss != null) rows.push(["Stop loss", `${trade.stopLoss} pips`]);
  if (trade.followedPlan != null) rows.push(["Plan", trade.followedPlan ? "Followed" : "Not followed"]);
  return (
    <section className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10" aria-label="Trade">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-white/45">{k}</dt>
            <dd className="text-right font-medium tabular-nums" style={k === "Result" ? { color: meta.color } : undefined}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      {trade.notes.trim() && <p className="mt-2.5 whitespace-pre-wrap border-t border-white/10 pt-2.5 text-xs leading-relaxed text-white/75">{trade.notes}</p>}
    </section>
  );
}
