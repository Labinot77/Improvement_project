"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { ChevronDown, ExternalLink, StickyNote } from "lucide-react";
import { CARD } from "@/constants/ui";
import { SIDE_META } from "@/constants/trading";
import { byTime } from "@/app/trading/data/stats";
import { cn } from "@/lib/utils";
import { OutcomeBadge, RValue } from "./ui";
import type { Trade } from "@/types/trading";

const STEP = 30;

function Charts({ t }: { t: Trade }) {
  const links = ([["1M", t.chart1m], ["15M", t.chart15m], ["4H", t.chart4h]] as const).filter(([, u]) => u);
  if (!links.length) return <span className="text-muted-foreground/50">—</span>;
  return (
    <span className="flex gap-1">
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

const Muted = ({ v }: { v: string | null | undefined }) => (v ? <>{v}</> : <span className="text-muted-foreground/50">—</span>);

/** Every trade in the period, newest first. Table on wide screens, cards on phones. */
export function History({ trades, onOpen, title }: { trades: Trade[]; onOpen: (t: Trade) => void; title: string }) {
  const [shown, setShown] = useState(STEP);
  const rows = [...trades].sort(byTime).reverse();
  const visible = rows.slice(0, shown);

  return (
    <section className={cn(CARD, "overflow-hidden")}>
      <div className="flex items-baseline justify-between gap-3 px-5 pt-5 sm:px-6">
        <h2 className="text-lg font-semibold">Trades</h2>
        <span className="text-sm text-muted-foreground">{title}</span>
      </div>

      {rows.length === 0 ? (
        <p className="m-5 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground sm:m-6">No trades match.</p>
      ) : (
        <>
          {/* Wide screens: the spreadsheet, tidied */}
          <div className="mt-3 overflow-x-auto max-lg:hidden">
            <table className="w-full min-w-[60rem] text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/40 text-left text-2xs font-medium text-muted-foreground">
                  {["Date", "Session", "Bias", "W/L", "L/S", "EP/EEP", "SL", "Result", "Exp RR", "Target", "Direction", "Confluence", "Charts", ""].map((h, i) => (
                    <th key={i} className={cn("whitespace-nowrap px-3 py-2 font-medium first:pl-6", ["SL", "Result", "Exp RR"].includes(h) && "text-right")}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((t) => (
                  <tr key={t.id} onClick={() => onOpen(t)} className="cursor-pointer transition-colors hover:bg-muted/40" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(t)}>
                    <td className="whitespace-nowrap py-2.5 pl-6 pr-3 tabular-nums">{format(parseISO(t.date), "EEE d MMM")}</td>
                    <td className="px-3 py-2.5"><Muted v={t.session} /></td>
                    <td className="px-3 py-2.5"><Muted v={t.dailyBias} /></td>
                    <td className="px-3 py-2.5"><OutcomeBadge outcome={t.outcome} /></td>
                    <td className="px-3 py-2.5"><Muted v={t.side && SIDE_META[t.side].short} /></td>
                    <td className="px-3 py-2.5"><Muted v={t.entryType} /></td>
                    <td className="px-3 py-2.5 text-right tabular-nums"><Muted v={t.stopLoss != null ? `${t.stopLoss}P` : null} /></td>
                    <td className="px-3 py-2.5 text-right font-semibold"><RValue r={t.resultR} /></td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{t.expectedR != null ? `${t.expectedR}RR` : "—"}</td>
                    <td className="max-w-40 truncate px-3 py-2.5"><Muted v={t.target} /></td>
                    <td className="px-3 py-2.5"><Muted v={t.setup} /></td>
                    <td className="max-w-52 px-3 py-2.5">
                      {t.confluences.length ? <span className="line-clamp-1" title={t.confluences.join(", ")}>{t.confluences.join(", ")}</span> : <Muted v={null} />}
                    </td>
                    <td className="px-3 py-2.5"><Charts t={t} /></td>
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
                      <span className="text-sm font-medium">{format(parseISO(t.date), "EEE d MMM")}</span>
                      <RValue r={t.resultR} className="text-sm font-semibold" />
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {[t.side && SIDE_META[t.side].label, t.session, t.setup, t.expectedR != null && `exp ${t.expectedR}RR`].filter(Boolean).join(" · ") || "No details"}
                    </span>
                    {t.confluences.length > 0 && <span className="mt-0.5 block truncate text-xs text-muted-foreground/80">{t.confluences.join(", ")}</span>}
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
