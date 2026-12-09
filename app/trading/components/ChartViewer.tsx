"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Columns3, ExternalLink, ImageOff, Rows3, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Trade } from "@/types/trading";

/*
 * All of a trade's chart screenshots on one screen, so the timeframes can be read together.
 * Ordered top-down (4H → 15M → 1M). TradingView snapshot links (tradingview.com/x/<id>/) are
 * shown as their image; a direct image link is shown as is; anything else stays a link.
 *
 *   Desktop: side by side (columns) or stacked (rows), remembered on this device.
 *   Phone:   stacked, scrolling.
 *   Tap a chart to see it alone, full size; ← → (or the tabs) switch timeframe; Esc steps back.
 *
 * Its own full-screen layer above the drawers (not a drawer: it needs the whole screen). An open
 * drawer turns off pointer events on <body>, so this layer turns them back on for itself.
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

type Layout = "columns" | "rows";
const LAYOUT_KEY = "trading.charts.layout";

function readLayout(): Layout {
  try {
    return localStorage.getItem(LAYOUT_KEY) === "rows" ? "rows" : "columns";
  } catch {
    return "columns";
  }
}

const wideQuery = "(min-width: 768px)";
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

const CHIP = "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors";

export function ChartViewer({ charts, title, onClose }: { charts: ChartFrame[]; title: string; onClose: () => void }) {
  const wide = useWide();
  const [layout, setLayoutState] = useState<Layout>(readLayout);
  const [focus, setFocus] = useState<number | null>(null);
  const setLayout = (l: Layout) => {
    setLayoutState(l);
    try {
      localStorage.setItem(LAYOUT_KEY, l);
    } catch {}
  };

  const step = useCallback((d: number) => setFocus((f) => (f == null ? f : (f + d + charts.length) % charts.length)), [charts.length]);

  // Keys: handled here first (capture), so Esc never also closes the drawer underneath
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (focus != null) setFocus(null);
        else onClose();
      } else if (focus != null && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
      } else if (/^[1-3]$/.test(e.key) && Number(e.key) <= charts.length) {
        setFocus(Number(e.key) - 1);
      }
    }
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [focus, onClose, step, charts.length]);

  // The page behind doesn't scroll while this is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const rows = !wide || layout === "rows";
  const shown = focus == null ? charts.map((c, i) => [c, i] as const) : [[charts[focus], focus] as const];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title}: charts`}
      className="pointer-events-auto fixed inset-0 z-[80] flex flex-col bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      // React passes events from a portal up to whoever rendered it (a trade row, a drawer):
      // nothing in here should also count as a tap on those
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="truncate text-xs text-muted-foreground">{focus == null ? `${charts.length} timeframe${charts.length === 1 ? "" : "s"} · tap one to enlarge` : "← → to switch · Esc for all"}</p>
        </div>

        {/* Timeframe tabs: All, or one */}
        <div role="tablist" aria-label="Timeframe" className="flex rounded-lg bg-muted p-0.5">
          {charts.length > 1 && (
            <button type="button" role="tab" aria-selected={focus == null} onClick={() => setFocus(null)} className={cn(CHIP, "h-7", focus == null ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}>
              All
            </button>
          )}
          {charts.map((c, i) => (
            <button key={c.label} type="button" role="tab" aria-selected={focus === i} onClick={() => setFocus(i)} className={cn(CHIP, "h-7", focus === i ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}>
              {c.label}
            </button>
          ))}
        </div>

        {wide && focus == null && charts.length > 1 && (
          <div role="radiogroup" aria-label="Layout" className="hidden rounded-lg bg-muted p-0.5 md:flex">
            <button type="button" role="radio" aria-checked={layout === "columns"} aria-label="Side by side" title="Side by side" onClick={() => setLayout("columns")} className={cn(CHIP, "h-7 px-2", layout === "columns" ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}>
              <Columns3 className="size-4" />
            </button>
            <button type="button" role="radio" aria-checked={layout === "rows"} aria-label="Stacked" title="Stacked" onClick={() => setLayout("rows")} className={cn(CHIP, "h-7 px-2", layout === "rows" ? "bg-card text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}>
              <Rows3 className="size-4" />
            </button>
          </div>
        )}

        <button type="button" onClick={onClose} aria-label="Close charts" className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="size-5" />
        </button>
      </div>

      {/* Charts */}
      <div
        className={cn(
          "min-h-0 flex-1 gap-2 p-2 sm:gap-3 sm:p-3",
          focus != null ? "flex" : rows ? (wide ? "grid auto-rows-fr" : "flex flex-col overflow-y-auto") : "grid auto-cols-fr grid-flow-col",
        )}
      >
        {shown.map(([c, i]) => (
          <Panel key={c.label} chart={c} big={focus != null} phoneStack={!wide && focus == null} onOpen={() => setFocus(focus == null ? i : null)} />
        ))}
      </div>
    </div>,
    document.body,
  );
}

function Panel({ chart, big, phoneStack, onOpen }: { chart: ChartFrame; big: boolean; phoneStack: boolean; onOpen: () => void }) {
  const src = chartImage(chart.url);
  const [failed, setFailed] = useState(false);
  return (
    <figure className={cn("relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-muted/30", phoneStack && "min-h-[38svh] flex-none")}>
      <figcaption className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
        <span className="text-xs font-semibold tracking-wide">{chart.label}</span>
        <a href={chart.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          Open on TradingView <ExternalLink className="size-3" />
        </a>
      </figcaption>
      {src && !failed ? (
        <button type="button" onClick={onOpen} aria-label={big ? `Show all charts` : `Enlarge ${chart.label} chart`} className={cn("relative min-h-0 flex-1", big ? "cursor-zoom-out" : "cursor-zoom-in")}>
          {/* eslint-disable-next-line @next/next/no-img-element -- remote snapshot, shown as is */}
          <img src={src} alt={`${chart.label} chart`} onError={() => setFailed(true)} referrerPolicy="no-referrer" className="absolute inset-0 size-full object-contain" />
        </button>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center text-sm text-muted-foreground">
          <ImageOff className="size-5" />
          {src ? "Couldn't load this snapshot." : "This link isn't an image, so it can't be shown here."}
          <a href={chart.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline">
            Open it <ExternalLink className="size-3.5" />
          </a>
        </div>
      )}
    </figure>
  );
}
