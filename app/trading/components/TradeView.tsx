"use client";

import { useState, type ReactNode } from "react";
import { CandlestickChart, Copy, ExternalLink, LayoutGrid, Pencil, Trash2 } from "lucide-react";
import { ChartViewer, tradeCharts } from "./ChartViewer";
import { Modal, ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { OUTCOME_META, SIDE_META, TRADING_COLOR, fmtR, optionColor } from "@/constants/trading";
import { toDate } from "@/app/calendar/data/main";
import { cn } from "@/lib/utils";
import { OutcomeBadge, RValue } from "./ui";
import { keyedValue, tradeOptions } from "@/app/trading/data/filters";
import type { Trade, TradeConfig } from "@/types/trading";

/** Option names with their colour; archived ones are marked */
function OptionTags({ opts, wrap }: { opts: TradeConfig["options"]; wrap?: boolean }) {
  return (
    <span className={cn("inline-flex gap-1.5", wrap ? "flex-wrap" : "flex-wrap justify-end")}>
      {opts.map((o) => (
        <span
          key={o.id}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium"
          style={{ background: `color-mix(in oklab, ${optionColor(o.color)} 15%, transparent)` }}
          title={o.archived ? "Archived option" : undefined}
        >
          {o.color && <span className="size-1.5 rounded-full" style={{ background: optionColor(o.color) }} />}
          {o.value}
          {o.archived && <span className="font-normal text-muted-foreground">(archived)</span>}
        </span>
      ))}
    </span>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children ?? <span className="text-muted-foreground/60">—</span>}</dd>
    </div>
  );
}

/** Result vs expected: one bar each on the same scale */
function ResultVsExpected({ t }: { t: Trade }) {
  if (t.expectedR == null || t.expectedR <= 0) return null;
  const max = Math.max(t.expectedR, Math.abs(t.resultR), 1);
  const bar = (v: number, color: string) => (
    <div className="h-2 overflow-hidden rounded-full bg-foreground/[0.06]">
      <div className="h-full rounded-full" style={{ width: `${(Math.abs(v) / max) * 100}%`, background: color }} />
    </div>
  );
  const ratio = t.resultR / t.expectedR;
  return (
    <div className="space-y-2.5 rounded-xl border border-border p-4">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold">Result vs plan</p>
        <p className="text-xs text-muted-foreground">{t.outcome === "win" ? `${Math.round(ratio * 100)}% of the target captured` : t.outcome === "loss" ? "Stopped before the target" : "Closed at break even"}</p>
      </div>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs">
        <span className="text-muted-foreground">Expected</span>
        {bar(t.expectedR, "color-mix(in oklab, var(--trade-accent) 60%, transparent)")}
        <span className="text-right tabular-nums">{fmtR(t.expectedR)}</span>
        <span className="text-muted-foreground">Actual</span>
        {bar(t.resultR, OUTCOME_META[t.outcome].color)}
        <RValue r={t.resultR} className="text-right" />
      </div>
    </div>
  );
}

export function TradeView({
  trade: t,
  config,
  open,
  onOpenChange,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  trade: Trade | null;
  config: TradeConfig;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onEdit: (t: Trade) => void;
  onDuplicate: (t: Trade) => void;
  onDelete: (t: Trade) => void;
}) {
  // Categories to show: active ones that apply to this outcome, plus any (even archived) the trade has values in
  const cats = t
    ? config.categories
        .map((c) => ({ c, opts: tradeOptions(t, c.id, config) }))
        .filter(({ c, opts }) => opts.length > 0 || (!c.archived && (!c.outcomeOnly || c.outcomeOnly === t.outcome)))
    : [];
  const single = cats.filter(({ c }) => !c.multi);
  const multi = cats.filter(({ c }) => c.multi);
  const charts = t ? tradeCharts(t) : [];
  // Which trade's charts are open (so they never carry over to another trade)
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewing = open && !!t && viewingId === t.id;
  return (
    <Modal open={open && !!t} onOpenChange={onOpenChange} size="md">
      {t && (
        <>
          <ModalHeader
            icon={<CandlestickChart />}
            color={OUTCOME_META[t.outcome].color}
            eyebrow={`Trade #${t.seq} · ${toDate(t.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`}
            title={
              <span className="flex items-center gap-2">
                <RValue r={t.resultR} /> <OutcomeBadge outcome={t.outcome} />
              </span>
            }
            subtitle={[t.side && SIDE_META[t.side].label, keyedValue(t, "session", config), keyedValue(t, "setup", config)].filter(Boolean).join(" · ") || "Trade"}
          />
          <ModalBody className="space-y-4">
            <ResultVsExpected t={t} />

            {charts.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setViewingId(t.id)}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ background: TRADING_COLOR }}
                >
                  <LayoutGrid className="size-4" /> {charts.length > 1 ? `View all ${charts.length} charts together` : `View ${charts[0].label} chart`}
                </button>
                <div className={cn("grid gap-2", charts.length === 3 ? "grid-cols-3" : charts.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
                  {charts.map(({ label, url }) => (
                    <a
                      key={label}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border text-xs font-medium transition-colors hover:bg-muted/60"
                      style={{ color: TRADING_COLOR }}
                    >
                      {label} <ExternalLink className="size-3" />
                    </a>
                  ))}
                </div>
              </div>
            )}
            {viewing && charts.length > 0 && <ChartViewer charts={charts} title={`Trade #${t.seq} · ${toDate(t.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`} onClose={() => setViewingId(null)} />}

            <dl className="divide-y divide-border rounded-xl border border-border px-4">
              <Row label="Position">{t.side && SIDE_META[t.side].label}</Row>
              <Row label="Stop loss">{t.stopLoss != null ? `${t.stopLoss} pips` : null}</Row>
              <Row label="Expected RR">{t.expectedR != null ? `${t.expectedR}RR` : null}</Row>
              <Row label="Followed plan">{t.followedPlan == null ? null : t.followedPlan ? <span style={{ color: "var(--trade-win)" }}>Yes</span> : <span style={{ color: "var(--trade-loss)" }}>No</span>}</Row>
              {single.map(({ c, opts }) => (
                <Row key={c.id} label={c.name}>
                  {opts.length ? <OptionTags opts={opts} /> : null}
                </Row>
              ))}
            </dl>

            {multi.map(({ c, opts }) => (
              <div key={c.id}>
                <p className="mb-2 text-xs font-medium text-muted-foreground">{c.name}</p>
                {opts.length ? <OptionTags opts={opts} wrap /> : <p className="text-sm text-muted-foreground">None recorded</p>}
              </div>
            ))}

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Notes</p>
              {t.notes ? <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{t.notes}</p> : <p className="text-sm text-muted-foreground">No notes. Add why you entered and what you learned.</p>}
            </div>
          </ModalBody>
          <ModalFooter
            start={
              <>
                <ModalButton variant="danger" icon aria-label="Delete trade" onClick={() => onDelete(t)}>
                  <Trash2 />
                </ModalButton>
                <ModalButton variant="ghost" icon aria-label="Duplicate as a new trade" title="Duplicate as a new trade" onClick={() => onDuplicate(t)}>
                  <Copy />
                </ModalButton>
              </>
            }
          >
            <ModalButton onClick={() => onEdit(t)}>
              <Pencil /> Edit
            </ModalButton>
          </ModalFooter>
        </>
      )}
    </Modal>
  );
}
