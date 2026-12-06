"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CandlestickChart, ChevronDown, ExternalLink, Settings2, Trash2 } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { ModalBody, ModalButton, ModalField, ModalFooter, ModalHeader, fieldInvalid, modalField, modalTextarea, useAutoFocus } from "@/app/components/Modal";
import { Skeleton } from "@/components/ui/skeleton";
import { useModal } from "@/providers/Modalprovider";
import { today as todayISO } from "@/lib/mics/date";
import { removeTrade } from "@/app/trading/actions/main";
import { toast } from "@/lib/toast";
import { useTradeConfig } from "./useTradeConfig";
import { OUTCOME_META, OUTCOMES, SIDE_META, TRADING_COLOR, fmtR } from "@/constants/trading";
import { saveTrade } from "@/app/trading/actions/main";
import { EXPAND } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Chips, OptionChips } from "./ui";
import type { FormSection, Outcome, Side, Trade, TradeCategory, TradeConfig, TradeInput } from "@/types/trading";

type Draft = Omit<TradeInput, "stopLoss" | "resultR" | "expectedR"> & { stopLoss: string; resultR: string; expectedR: string };

const blank = (date: string): Draft => ({
  date,
  outcome: "win",
  side: null,
  stopLoss: "",
  resultR: "",
  expectedR: "",
  optionIds: [],
  followedPlan: null,
  chart1m: "",
  chart15m: "",
  chart4h: "",
  notes: "",
});

const toDraft = (t: Trade): Draft => ({
  date: t.date,
  outcome: t.outcome,
  side: t.side,
  optionIds: t.optionIds,
  followedPlan: t.followedPlan,
  notes: t.notes,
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

export type TradeFormProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trade?: Trade | null;
  /** Prefill for a new trade (date, and the session/bias already used that day) */
  defaults?: Partial<Trade>;
  /** The caller's categories, if it has them; otherwise they're loaded */
  config?: TradeConfig;
  /** Delete handler (the trading page updates its list right away); a plain confirm + delete otherwise. `close` closes this form. */
  onDelete?: (t: Trade, close: () => void) => void;
};

/**
 * New / edit trade (content only: opened through the modal provider as "trade_form", so it stacks
 * like every other drawer and works from anywhere, including the Create button).
 */
export function TradeForm({ onOpenChange, trade, defaults, config: initial, onDelete }: TradeFormProps) {
  const { config, error } = useTradeConfig(initial);
  const modal = useModal();
  const today = todayISO();

  // Without a handler from the page: confirm, delete, close
  const close = () => onOpenChange(false);
  const remove = onDelete ? (t: Trade) => onDelete(t, close) : (t: Trade) =>
      modal.open("confirm", {
        title: `Delete trade #${t.seq}?`,
        description: "It will be removed and your stats recalculated. Other trades keep their numbers.",
        confirmLabel: "Delete",
        destructive: true,
        onConfirm: async () => {
          const res = await removeTrade(t.id).catch(() => ({ error: "Couldn't reach the server." }));
          if (res.error) return void toast.error(`Couldn't delete: ${res.error}`);
          toast.success("Trade deleted");
          close();
        },
      });

  if (!config)
    return (
      <>
        <ModalHeader icon={<CandlestickChart />} color={TRADING_COLOR} title={trade ? "Edit trade" : "New trade"} subtitle={error ?? "Loading your trade properties…"} />
        <ModalBody className="space-y-3" aria-busy>
          {!error && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
        </ModalBody>
      </>
    );
  return <TradeFormBody onOpenChange={onOpenChange} trade={trade} defaults={defaults} config={config} onDelete={remove} onConfigure={() => modal.open("trade_options", {})} today={today} />;
}

type BodyProps = {
  onOpenChange: (open: boolean) => void;
  trade?: Trade | null;
  defaults?: Partial<Trade>;
  config: TradeConfig;
  onDelete: (t: Trade) => void;
  onConfigure: () => void;
  today: string;
};

/** The form itself, in four short sections */
function TradeFormBody({ onOpenChange, trade, defaults, config, onDelete, onConfigure, today }: BodyProps) {
  const { setDismissLocked } = useModal();
  const autoFocus = useAutoFocus();
  // Options of categories tied to an outcome (e.g. loss reason): not carried over when duplicating
  const outcomeBound = new Set(config.options.filter((o) => config.categories.find((c) => c.id === o.categoryId)?.outcomeOnly).map((o) => o.id));
  const withoutOutcomeOnly = (ids: string[]) => ids.filter((id) => !outcomeBound.has(id));
  const [d, setD] = useState<Draft>(() =>
    trade
      ? toDraft(trade)
      : defaults && "resultR" in defaults
        ? // Duplicate: same context, fresh result, charts and notes
          { ...toDraft(defaults as Trade), date: defaults.date ?? today, outcome: "win", resultR: "", optionIds: withoutOutcomeOnly((defaults as Trade).optionIds), followedPlan: null, chart1m: "", chart15m: "", chart4h: "", notes: "" }
        : { ...blank(defaults?.date ?? today), optionIds: defaults?.optionIds ?? [] },
  );
  const [openSec, setOpenSec] = useState({ info: true, exec: true, analysis: !!trade || !!defaults?.optionIds?.length, review: !!trade && !!(trade.notes || trade.chart1m || trade.chart15m || trade.chart4h) });
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // While saving, swiping / Esc / Back can't close the form
  useEffect(() => {
    setDismissLocked(pending);
    return () => setDismissLocked(false);
  }, [pending, setDismissLocked]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));
  const optionsOf = (c: TradeCategory) => config.options.filter((o) => o.categoryId === c.id);
  const optionName = new Map(config.options.map((o) => [o.id, o.value]));
  /** Does this category show for the current outcome? */
  const applies = (c: TradeCategory, outcome: Outcome) => !c.outcomeOnly || c.outcomeOnly === outcome;
  // Categories in a section: active ones, plus archived ones this trade still has values in
  const sectionCats = (section: FormSection) =>
    config.categories.filter((c) => c.section === section && applies(c, d.outcome) && (!c.archived || optionsOf(c).some((o) => d.optionIds.includes(o.id))));
  const picked = (c: TradeCategory) => optionsOf(c).map((o) => o.id).filter((id) => d.optionIds.includes(id));
  function setPicked(c: TradeCategory, ids: string[]) {
    const own = new Set(optionsOf(c).map((o) => o.id));
    setD((p) => ({ ...p, optionIds: [...p.optionIds.filter((id) => !own.has(id)), ...ids] }));
  }
  const summary = (section: FormSection) =>
    sectionCats(section)
      .map((c) => picked(c).map((id) => optionName.get(id)).join(", "))
      .filter(Boolean);
  function renderCats(section: FormSection) {
    return sectionCats(section).map((c) => (
      <Labeled key={c.id} label={c.name} hint={c.multi ? "Pick all that applied" : picked(c).length > 1 ? "Now one choice: tap the one to keep" : undefined}>
        <OptionChips category={c} options={optionsOf(c)} value={picked(c)} onChange={(ids) => setPicked(c, ids)} />
      </Labeled>
    ));
  }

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
    // Choices in categories that don't apply to this outcome (a loss reason on a win) are dropped
    const hidden = new Set(config.options.filter((o) => !applies(config.categories.find((c) => c.id === o.categoryId)!, d.outcome)).map((o) => o.id));
    const input: TradeInput = { ...d, optionIds: d.optionIds.filter((id) => !hidden.has(id)), resultR: r, expectedR: exp, stopLoss: sl, chart1m: d.chart1m || null, chart15m: d.chart15m || null, chart4h: d.chart4h || null };
    const res = await saveTrade(trade?.id ?? null, input).catch(() => ({ error: "Couldn't reach the server. Try again." }) as { error?: string });
    setPending(false);
    if (res.error) setError(res.error);
    else onOpenChange(false);
  }

  const infoSummary = [...summary("info"), d.side && SIDE_META[d.side].label].filter(Boolean).join(" · ");
  const analysisSummary = [...summary("analysis"), d.followedPlan != null && (d.followedPlan ? "Followed plan" : "Broke plan")].filter(Boolean).join(" · ") || sectionCats("analysis").map((c) => c.name).join(", ") || "Followed plan";
  const reviewSummary = [d.chart1m || d.chart15m || d.chart4h ? "Charts linked" : null, d.notes ? "Notes" : null].filter(Boolean).join(" · ") || "Chart links and notes";

  return (
    <>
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
          {renderCats("info")}
          <Labeled label="Position (L / S)">
            <Chips label="Position" options={["long", "short"] as Side[]} value={d.side} onChange={(v) => set("side", v as Side | null)} render={(s) => SIDE_META[s].label} />
          </Labeled>
        </Section>

        <Section
          title="Trade execution"
          summary={[...summary("exec"), sl != null && `${sl}P SL`, exp != null && `${exp}RR expected`].filter(Boolean).join(" · ") || ["Stop loss", "expected RR", ...sectionCats("exec").map((c) => c.name)].join(", ")}
          open={openSec.exec}
          onToggle={() => setOpenSec((s) => ({ ...s, exec: !s.exec }))}
        >
          <div className="grid grid-cols-2 gap-3">
            <ModalField label="Stop loss (pips)" htmlFor="t-sl" error={touched ? slError : null}>
              <input id="t-sl" inputMode="decimal" value={d.stopLoss} onChange={(e) => set("stopLoss", e.target.value)} placeholder="e.g. 5" className={cn(modalField, "tabular-nums", touched && slError && fieldInvalid)} />
            </ModalField>
            <ModalField label="Expected RR" htmlFor="t-exp" error={touched ? expError : null}>
              <input id="t-exp" inputMode="decimal" value={d.expectedR} onChange={(e) => set("expectedR", e.target.value)} placeholder="e.g. 2.5" className={cn(modalField, "tabular-nums", touched && expError && fieldInvalid)} />
            </ModalField>
          </div>
          {renderCats("exec")}
        </Section>

        <Section title="Trade analysis" summary={analysisSummary} open={openSec.analysis} onToggle={() => setOpenSec((s) => ({ ...s, analysis: !s.analysis }))}>
          {renderCats("analysis")}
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
          <button type="button" onClick={onConfigure} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
            <Settings2 className="size-3.5" /> Add or change categories
          </button>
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
    </>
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
