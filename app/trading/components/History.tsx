"use client";

import { useEffect, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { Check, ChevronDown, Columns3, ExternalLink, LayoutGrid, RotateCcw, StickyNote } from "lucide-react";
import { ChartViewer, tradeCharts } from "./ChartViewer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CARD } from "@/constants/ui";
import { SIDE_META, TRADING_COLOR, optionColor } from "@/constants/trading";
import { byTime } from "@/app/trading/data/stats";
import { cn } from "@/lib/utils";
import { OutcomeBadge, RValue } from "./ui";
import { tradeOptions } from "@/app/trading/data/filters";
import { fitColumns, tableColumns, useColumnPrefs, type Column, type ColumnPrefs } from "./tableColumns";
import type { Trade, TradeConfig } from "@/types/trading";

const STEP = 30;

function Charts({ t }: { t: Trade }) {
  const links = ([["1M", t.chart1m], ["15M", t.chart15m], ["4H", t.chart4h]] as const).filter(([, u]) => u);
  const [viewing, setViewing] = useState(false);
  if (!links.length) return <span className="text-muted-foreground/50">—</span>;
  return (
    <span className="flex gap-1">
      {links.length > 1 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setViewing(true);
          }}
          className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-2xs font-semibold text-white hover:opacity-90"
          style={{ background: TRADING_COLOR }}
          title="View all charts together"
          aria-label={`View all charts for trade #${t.seq}`}
        >
          <LayoutGrid className="size-3" /> All
        </button>
      )}
      {viewing && <ChartViewer charts={tradeCharts(t)} title={`Trade #${t.seq}`} onClose={() => setViewing(false)} />}
      {links.map(([label, url]) => (
        <a
          key={label}
          href={url!}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-6 items-center gap-0.5 rounded-md bg-muted px-1.5 text-2xs font-medium text-muted-foreground hover:text-foreground"
          title={`Open ${label} chart`}
        >
          {label}
          <ExternalLink className="size-2.5" />
        </a>
      ))}
    </span>
  );
}

/** A category's options on a trade: coloured dots + names */
function OptionCell({ t, categoryId, config }: { t: Trade; categoryId: string; config: TradeConfig }) {
  const opts = tradeOptions(t, categoryId, config);
  if (!opts.length) return <span className="text-muted-foreground/50">—</span>;
  const text = opts.map((o) => o.value).join(", ");
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={text}>
      {opts.some((o) => o.color) && (
        <span className="flex shrink-0 -space-x-0.5">
          {opts
            .filter((o) => o.color)
            .slice(0, 3)
            .map((o) => (
              <span key={o.id} className="size-2 rounded-full ring-1 ring-card" style={{ background: optionColor(o.color) }} />
            ))}
        </span>
      )}
      <span className="truncate">{text}</span>
    </span>
  );
}

const RIGHT = new Set(["seq", "result", "exp", "sl"]);

// While the table scrolls sideways (only if you pinned more than fits), # and Date stay in place
function sticky(id: string, bg: string) {
  if (id === "seq") return cn("sticky left-0 z-10", bg);
  if (id === "date") return cn("sticky left-14 z-10 shadow-[1px_0_0_var(--border)]", bg);
  return null;
}

function Cell({ c, t, config }: { c: Column; t: Trade; config: TradeConfig }) {
  if (c.categoryId) return <OptionCell t={t} categoryId={c.categoryId} config={config} />;
  switch (c.id) {
    case "seq":
      return <span className="tabular-nums text-muted-foreground">{t.seq}</span>;
    case "date":
      return <span className="tabular-nums">{format(parseISO(t.date), "EEE d MMM")}</span>;
    case "outcome":
      return <OutcomeBadge outcome={t.outcome} />;
    case "result":
      return <RValue r={t.resultR} className="font-semibold" />;
    case "side":
      return <Muted v={t.side && SIDE_META[t.side].short} />;
    case "exp":
      return <span className="tabular-nums text-muted-foreground">{t.expectedR != null ? `${t.expectedR}RR` : "—"}</span>;
    case "sl":
      return <span className="tabular-nums"><Muted v={t.stopLoss != null ? `${t.stopLoss}P` : null} /></span>;
    case "charts":
      return <Charts t={t} />;
    default:
      return null;
  }
}

/** Show / hide columns. Columns that don't fit say so, and can be shown anyway. */
function ColumnsMenu({ cols, prefs, onChange, visible, noRoom, width }: { cols: ReturnType<typeof tableColumns>; prefs: ColumnPrefs; onChange: (p: ColumnPrefs) => void; visible: Set<string>; noRoom: Set<string>; width: number }) {
  const optional = cols.display.filter((c) => !c.essential);
  const left = optional.filter((c) => !visible.has(c.id)).length;
  const customised = prefs.hidden.length + prefs.pinned.length > 0;

  function toggle(id: string) {
    const hidden = prefs.hidden.filter((x) => x !== id);
    const pinned = prefs.pinned.filter((x) => x !== id);
    if (visible.has(id)) return onChange({ hidden: [...hidden, id], pinned });
    // Showing it: if it still wouldn't fit on its own, pin it so it shows anyway
    const next = { hidden, pinned };
    const fits = fitColumns(cols, next, width).visible.some((c) => c.id === id);
    onChange(fits ? next : { hidden, pinned: [...pinned, id] });
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground max-lg:hidden">
          <Columns3 className="size-3.5" />
          Columns
          {left > 0 && <span className="rounded-full bg-muted px-1.5 tabular-nums">{left} hidden</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 rounded-xl p-0">
        <div className="border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">Columns</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">#, Date, W/L and Result always show. The rest fill the space in priority order; every value is in the trade&apos;s details too.</p>
        </div>
        <ul className="max-h-80 overflow-y-auto p-1">
          {optional.map((c) => {
            const on = visible.has(c.id);
            const why = prefs.hidden.includes(c.id) ? "Hidden by you" : prefs.pinned.includes(c.id) ? "Always shown" : noRoom.has(c.id) ? "No room at this width" : null;
            return (
              <li key={c.id}>
                <button type="button" role="menuitemcheckbox" aria-checked={on} onClick={() => toggle(c.id)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-muted">
                  <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-transparent bg-foreground text-background" : "border-border")}>{on && <Check className="size-3" />}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{c.label}</span>
                  {why && <span className="shrink-0 text-2xs text-muted-foreground">{why}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {customised && (
          <div className="border-t border-border p-1">
            <button type="button" onClick={() => onChange({ hidden: [], pinned: [] })} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              <RotateCcw className="size-3.5" /> Back to automatic
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

const Muted = ({ v }: { v: string | null | undefined }) => (v ? <>{v}</> : <span className="text-muted-foreground/50">—</span>);

/** Every trade in the period, newest first. Table on wide screens, cards on phones. */
export function History({ trades, config, onOpen, title }: { trades: Trade[]; config: TradeConfig; onOpen: (t: Trade) => void; title: string }) {
  // One column per category: active ones, plus archived ones that these trades still use
  const used = new Set(trades.flatMap((t) => t.optionIds));
  const columns = config.categories.filter((c) => !c.archived || config.options.some((o) => o.categoryId === c.id && used.has(o.id)));
  const [shown, setShown] = useState(STEP);
  const rows = [...trades].sort(byTime).reverse();
  const visible = rows.slice(0, shown);
  // Phone cards: the first few single-choice categories on one line, the first multi-choice one below
  const singles = columns.filter((c) => !c.multi).slice(0, 3);
  const multis = columns.filter((c) => c.multi).slice(0, 1);

  // Wide screens: fit the columns into the space the card actually has
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [rows.length]);
  const [prefs, savePrefs] = useColumnPrefs();
  const cols = tableColumns(config, used);
  const fit = fitColumns(cols, prefs, width ?? 1000);
  const overflowing = width != null && fit.width > width; // only when you've pinned more than fits

  return (
    <section className={cn(CARD, "overflow-hidden")}>
      <div className="flex items-baseline justify-between gap-3 px-5 pt-5 sm:px-6">
        <h2 className="text-lg font-semibold">Trades</h2>
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm text-muted-foreground">{title}</span>
          {rows.length > 0 && <ColumnsMenu cols={cols} prefs={prefs} onChange={savePrefs} visible={new Set(fit.visible.map((c) => c.id))} noRoom={fit.noRoom} width={width ?? 1000} />}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="m-5 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground sm:m-6">No trades match.</p>
      ) : (
        <>
          {/* Wide screens: the spreadsheet, tidied. Columns fit the width (see tableColumns.ts). */}
          <div ref={box} className="mt-3 overflow-x-auto overscroll-x-contain max-lg:hidden">
            <table className="w-full table-fixed text-sm" style={{ minWidth: fit.width }}>
              <colgroup>
                {fit.visible.map((c) => (
                  <col key={c.id} style={c.categoryId ? undefined : { width: c.width }} />
                ))}
                <col style={{ width: 44 }} />
              </colgroup>
              <thead>
                <tr className="border-y border-border bg-muted/40 text-left text-2xs font-medium text-muted-foreground">
                  {fit.visible.map((c) => (
                    <th key={c.id} className={cn("truncate whitespace-nowrap px-3 py-2 font-medium", c.id === "seq" && "pl-6", RIGHT.has(c.id) && "text-right", overflowing && sticky(c.id, "bg-muted"))} title={c.label}>
                      {c.label}
                    </th>
                  ))}
                  <th className="pr-6" aria-label="Notes" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((t) => (
                  <tr key={t.id} onClick={() => onOpen(t)} className="group cursor-pointer transition-colors hover:bg-muted/40" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(t)}>
                    {fit.visible.map((c) => (
                      <td key={c.id} className={cn("overflow-hidden whitespace-nowrap px-3 py-2.5", c.id === "seq" && "pl-6", RIGHT.has(c.id) && "text-right", overflowing && sticky(c.id, "bg-card group-hover:bg-muted"))}>
                        <Cell c={c} t={t} config={config} />
                      </td>
                    ))}
                    <td className="pr-6 text-muted-foreground">{t.notes && <StickyNote className="size-3.5" aria-label="Has notes" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones / tablets: one card per trade */}
          <ul className="mt-3 divide-y divide-border border-t border-border lg:hidden">
            {visible.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onOpen(t)} className="flex w-full items-start gap-3 px-5 py-3 text-left transition-colors active:bg-muted/60">
                  <OutcomeBadge outcome={t.outcome} className="mt-0.5" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium">
                        <span className="mr-1.5 text-xs font-normal tabular-nums text-muted-foreground">#{t.seq}</span>
                        {format(parseISO(t.date), "EEE d MMM")}
                      </span>
                      <RValue r={t.resultR} className="text-sm font-semibold" />
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {[t.side && SIDE_META[t.side].label, ...singles.map((c) => tradeOptions(t, c.id, config).map((o) => o.value).join(", ")), t.expectedR != null && `exp ${t.expectedR}RR`].filter(Boolean).join(" · ") || "No details"}
                    </span>
                    {multis.map((c) => {
                      const v = tradeOptions(t, c.id, config).map((o) => o.value).join(", ");
                      return v ? (
                        <span key={c.id} className="mt-0.5 block truncate text-xs text-muted-foreground/80">
                          {v}
                        </span>
                      ) : null;
                    })}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {rows.length > shown && (
            <div className="border-t border-border p-3 text-center">
              <button type="button" onClick={() => setShown((n) => n + STEP)} className="inline-flex h-9 items-center gap-1 rounded-lg px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                Show more <span className="tabular-nums">({rows.length - shown} left)</span> <ChevronDown className="size-4" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
