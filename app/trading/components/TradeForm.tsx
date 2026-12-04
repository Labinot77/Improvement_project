"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CandlestickChart, ChevronDown, ExternalLink, Trash2 } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { Modal, ModalBody, ModalButton, ModalField, ModalFooter, ModalHeader, fieldInvalid, modalField, modalTextarea, useAutoFocus } from "@/app/components/Modal";
import { OPTION_FIELDS, OUTCOME_META, OUTCOMES, SIDE_META, TRADING_COLOR, fmtR } from "@/constants/trading";
import { saveTrade } from "@/app/trading/actions/main";
import { EXPAND } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Chips, OptionChips } from "./ui";
import type { OptionField, Outcome, Side, Trade, TradeInput, TradeOptions } from "@/types/trading";

type Draft = Omit<TradeInput, "stopLoss" | "resultR" | "expectedR"> & { stopLoss: string; resultR: string; expectedR: string };

const blank = (date: string): Draft => ({
  date,
  session: null,
  dailyBias: null,
  outcome: "win",
  entryType: null,
  side: null,
  stopLoss: "",
  resultR: "",
  expectedR: "",
  target: null,
  setup: null,
  confluences: [],
  lossReason: null,
  followedPlan: null,
  chart1m: "",
  chart15m: "",
  chart4h: "",
  notes: "",
});

const toDraft = (t: Trade): Draft => ({
  ...t,
  stopLoss: t.stopLoss == null ? "" : String(t.stopLoss),
  resultR: String(t.resultR),
  expectedR: t.expectedR == null ? "" : String(t.expectedR),
  chart1m: t.chart1m ?? "",
  chart15m: t.chart15m ?? "",
  chart4h: t.chart4h ?? "",
});

/** "2.5", "-1", "2,5RR", "+3r" -> number (or NaN) */
const parseR = (s: string) => Number(s.replace(",", ".").replace(/\s|r+$/gi, ""));

function Section({ title, summary, open, onToggle, children }: { title: string; summary?: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{title}</span>
          {!open && summary && <span className="block truncate text-xs text-muted-foreground">{summary}</span>}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !open && "-rotate-90")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div {...EXPAND} className="overflow-hidden">
            <div className="space-y-4 px-4 pb-4 pt-1">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trade?: Trade | null;
  /** Prefill for a new trade (date, and the session/bias already used that day) */
  defaults?: Partial<Trade>;
  options: TradeOptions;
  onDelete?: (t: Trade) => void;
  today: string;
};

/** New / edit trade, in four short sections */
export function TradeForm({ open, onOpenChange, trade, defaults, options, onDelete, today }: Props) {
  const autoFocus = useAutoFocus();
  const [d, setD] = useState<Draft>(() =>
    trade
      ? toDraft(trade)
      : defaults && "resultR" in defaults
        ? // Duplicate: same context, fresh result, charts and notes
          { ...toDraft(defaults as Trade), date: defaults.date ?? today, outcome: "win", resultR: "", lossReason: null, followedPlan: null, chart1m: "", chart15m: "", chart4h: "", notes: "" }
        : { ...blank(defaults?.date ?? today), session: defaults?.session ?? null, dailyBias: defaults?.dailyBias ?? null },
  );
  const [openSec, setOpenSec] = useState({ info: true, exec: true, analysis: !!trade, review: !!trade && !!(trade.notes || trade.chart1m || trade.chart15m || trade.chart4h) });
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));
  const opts = (f: OptionField) => options[f].map((o) => o.value);

  const r = parseR(d.resultR);
  const resultError = d.resultR.trim() === "" ? "Enter the result in R." : Number.isNaN(r) ? "Use a number like 2.5 or -1." : d.outcome === "win" && r <= 0 ? "A win needs a positive R." : d.outcome === "loss" && r >= 0 ? "A loss needs a negative R." : null;
  const exp = d.expectedR.trim() === "" ? null : parseR(d.expectedR);
  const expError = exp != null && (Number.isNaN(exp) || exp < 0) ? "0 or more." : null;
  const sl = d.stopLoss.trim() === "" ? null : Number(d.stopLoss.replace(",", "."));
  const slError = sl != null && (Number.isNaN(sl) || sl < 0) ? "0 or more." : null;

  // Typing the result picks W / L / BE for you
  function onResult(v: string) {
    set("resultR", v);
    const n = parseR(v);
    if (v.trim() !== "" && !Number.isNaN(n)) set("outcome", n > 0 ? "win" : n < 0 ? "loss" : "be");
  }
  function onOutcome(o: Outcome) {
    set("outcome", o);
    if (o === "be" && d.resultR.trim() === "") set("resultR", "0");
    if (o === "loss" && d.resultR.trim() === "") set("resultR", "-1");
  }

  async function save() {
    setTouched(true);
    if (resultError || expError || slError) {
      setOpenSec((s) => ({ ...s, exec: true }));
      return;
    }
    setPending(true);
    setError(null);
    const input: TradeInput = { ...d, resultR: r, expectedR: exp, stopLoss: sl, chart1m: d.chart1m || null, chart15m: d.chart15m || null, chart4h: d.chart4h || null };
    const res = await saveTrade(trade?.id ?? null, input).catch(() => ({ error: "Couldn't reach the server. Try again." }) as { error?: string });
    setPending(false);
    if (res.error) setError(res.error);
    else onOpenChange(false);
  }

  const infoSummary = [d.session, d.dailyBias, d.side && SIDE_META[d.side].label].filter(Boolean).join(" · ");
  const analysisSummary = [d.setup, d.confluences.join(", "), d.lossReason].filter(Boolean).join(" · ") || "Setup, confluences, loss reason";
  const reviewSummary = [d.chart1m || d.chart15m || d.chart4h ? "Charts linked" : null, d.notes ? "Notes" : null].filter(Boolean).join(" · ") || "Chart links and notes";

  return (
    <Modal open={open} onOpenChange={(o) => (o || !pending) && onOpenChange(o)} size="md">
      <ModalHeader icon={<CandlestickChart />} color={TRADING_COLOR} title={trade ? "Edit trade" : "New trade"} subtitle="Only the result is required. Everything else helps the stats." />
      <ModalBody className="space-y-3">
        {/* Outcome + result first: the two things every trade has */}
        <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">W / L</p>
            <Chips label="Outcome" options={OUTCOMES} value={d.outcome} allowEmpty={false} onChange={(v) => onOutcome(v as Outcome)} color={(o) => OUTCOME_META[o].color} render={(o) => OUTCOME_META[o].short} />
          </div>
          <ModalField label="Result (R)" htmlFor="t-result" error={touched ? resultError : null} hint={exp != null && !Number.isNaN(r) && !resultError ? `Expected ${fmtR(exp)}` : undefined}>
            <input
              id="t-result"
              autoFocus={autoFocus && !trade}
              inputMode="decimal"
              value={d.resultR}
              onChange={(e) => onResult(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
              placeholder="e.g. 2.5 or -1"
              aria-invalid={touched && !!resultError}
              className={cn(modalField, "tabular-nums", touched && resultError && fieldInvalid)}
            />
          </ModalField>
        </div>

        <Section title="Trade information" summary={infoSummary} open={openSec.info} onToggle={() => setOpenSec((s) => ({ ...s, info: !s.info }))}>
          <ModalField label="Date" htmlFor="t-date">
            <DatePicker id="t-date" value={d.date} onChange={(v) => set("date", v)} max={today} />
          </ModalField>
          <Labeled label="Session">
            <OptionChips field="session" label="Session" options={opts("session")} value={d.session} onChange={(v) => set("session", v as string | null)} />
          </Labeled>
          <Labeled label="Daily bias">
            <OptionChips field="daily_bias" label="Daily bias" options={opts("daily_bias")} value={d.dailyBias} onChange={(v) => set("dailyBias", v as string | null)} />
          </Labeled>
          <Labeled label="Position (L / S)">
            <Chips label="Position" options={["long", "short"] as Side[]} value={d.side} onChange={(v) => set("side", v as Side | null)} render={(s) => SIDE_META[s].label} />
          </Labeled>
        </Section>

        <Section
          title="Trade execution"
          summary={[d.entryType, sl != null && `${sl}P SL`, exp != null && `${exp}RR expected`, d.target].filter(Boolean).join(" · ") || "EP/EEP, stop loss, expected RR, target"}
          open={openSec.exec}
          onToggle={() => setOpenSec((s) => ({ ...s, exec: !s.exec }))}
        >
          <Labeled label={OPTION_FIELDS.entry_type.label}>
            <OptionChips field="entry_type" label="EP / EEP" options={opts("entry_type")} value={d.entryType} onChange={(v) => set("entryType", v as string | null)} />
          </Labeled>
          <div className="grid grid-cols-2 gap-3">
            <ModalField label="Stop loss (pips)" htmlFor="t-sl" error={touched ? slError : null}>
              <input id="t-sl" inputMode="decimal" value={d.stopLoss} onChange={(e) => set("stopLoss", e.target.value)} placeholder="e.g. 5" className={cn(modalField, "tabular-nums", touched && slError && fieldInvalid)} />
            </ModalField>
            <ModalField label="Expected RR" htmlFor="t-exp" error={touched ? expError : null}>
              <input id="t-exp" inputMode="decimal" value={d.expectedR} onChange={(e) => set("expectedR", e.target.value)} placeholder="e.g. 2.5" className={cn(modalField, "tabular-nums", touched && expError && fieldInvalid)} />
            </ModalField>
          </div>
          <Labeled label="Targeted structure">
            <OptionChips field="target" label="Target" options={opts("target")} value={d.target} onChange={(v) => set("target", v as string | null)} />
          </Labeled>
        </Section>

        <Section title="Trade analysis" summary={analysisSummary} open={openSec.analysis} onToggle={() => setOpenSec((s) => ({ ...s, analysis: !s.analysis }))}>
          <Labeled label="Direction (setup)">
            <OptionChips field="setup" label="Direction" options={opts("setup")} value={d.setup} onChange={(v) => set("setup", v as string | null)} />
          </Labeled>
          <Labeled label="Confluences" hint="Pick all that applied">
            <OptionChips field="confluence" label="Confluence" multi options={opts("confluence")} value={d.confluences} onChange={(v) => set("confluences", (v as string[]) ?? [])} />
          </Labeled>
          <Labeled label="Followed my plan?">
            <Chips
              label="Followed plan"
              options={["yes", "no"] as const}
              value={d.followedPlan == null ? null : d.followedPlan ? "yes" : "no"}
              onChange={(v) => set("followedPlan", v == null ? null : v === "yes")}
              color={(v) => (v === "yes" ? "var(--trade-win)" : "var(--trade-loss)")}
              render={(v) => (v === "yes" ? "Yes" : "No")}
            />
          </Labeled>
          {d.outcome === "loss" && (
            <Labeled label="Loss reason">
              <OptionChips field="loss_reason" label="Loss reason" options={opts("loss_reason")} value={d.lossReason} onChange={(v) => set("lossReason", v as string | null)} />
            </Labeled>
          )}
        </Section>

        <Section title="Charts & review" summary={reviewSummary} open={openSec.review} onToggle={() => setOpenSec((s) => ({ ...s, review: !s.review }))}>
          {(["chart1m", "chart15m", "chart4h"] as const).map((k) => (
            <ModalField key={k} label={`${k === "chart1m" ? "1M" : k === "chart15m" ? "15M" : "4H"} chart`} htmlFor={`t-${k}`}>
              <div className="flex gap-2">
                <input id={`t-${k}`} type="url" inputMode="url" value={d[k] ?? ""} onChange={(e) => set(k, e.target.value)} placeholder="https://www.tradingview.com/x/…" className={modalField} />
                {d[k] && /^https?:\/\//i.test(d[k]!) && (
                  <a href={d[k]!} target="_blank" rel="noopener noreferrer" className="grid size-10 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground" aria-label="Open chart">
                    <ExternalLink className="size-4" />
                  </a>
                )}
              </div>
            </ModalField>
          ))}
          <ModalField label="Notes" htmlFor="t-notes">
            <textarea id="t-notes" rows={5} maxLength={10000} value={d.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Why you entered, what happened, what you'd do differently…" className={modalTextarea} />
          </ModalField>
        </Section>
      </ModalBody>
      <ModalFooter
        cancel
        error={error}
        start={
          trade &&
          onDelete && (
            <ModalButton variant="danger" icon aria-label="Delete trade" disabled={pending} onClick={() => onDelete(trade)}>
              <Trash2 />
            </ModalButton>
          )
        }
      >
        <ModalButton loading={pending} onClick={save}>
          {pending ? "Saving…" : trade ? "Save changes" : "Save trade"}
        </ModalButton>
      </ModalFooter>
    </Modal>
  );
}

function Labeled({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted-foreground">
        {label} {hint && <span className="font-normal text-muted-foreground/75">· {hint}</span>}
      </p>
      {children}
    </div>
  );
}
