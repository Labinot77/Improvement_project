"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Braces, Check, ChevronDown, CircleCheck, Download, FileSpreadsheet, Lock } from "lucide-react";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";
import { exportTrades } from "@/app/trading/actions/main";
import { GROUPS, exportFields, type ExportField, type ExportFormat, type FieldGroup } from "@/app/trading/data/export";
import { FADE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { TRADING_COLOR } from "@/constants/trading";
import type { TradeCategory } from "@/types/trading";

/*
 * Export the selected trades (opened from the bulk-action bar). Pick CSV or JSON and which
 * fields to include; everything is included by default. The file is built on the server from
 * the database records of exactly these trades in this workspace, then downloaded. Nothing is
 * changed. Your format and field choices are remembered on this device.
 */

const PREFS_KEY = "trading.export";
type Prefs = { format: ExportFormat; off: string[] };

function readPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null") as Partial<Prefs> | null;
    return { format: p?.format === "json" ? "json" : "csv", off: Array.isArray(p?.off) ? p.off.filter((x) => typeof x === "string") : [] };
  } catch {
    return { format: "csv", off: [] };
  }
}
function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {}
}

/** Today on this device, for the file name */
const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function download(filename: string, content: string, format: ExportFormat) {
  const blob = new Blob([content], { type: format === "csv" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before the file is released
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const FORMATS: { id: ExportFormat; label: string; icon: typeof FileSpreadsheet; hint: string }[] = [
  { id: "csv", label: "CSV", icon: FileSpreadsheet, hint: "One row per trade. Opens in Excel and Google Sheets; most AI tools read it." },
  { id: "json", label: "JSON", icon: Braces, hint: "Typed values plus a description of every field. Best for detailed AI analysis." },
];

export function ExportTrades({
  onOpenChange,
  workspace,
  ids,
  categories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: { id: string; name: string };
  ids: string[];
  categories: TradeCategory[];
}) {
  const fields = useMemo(() => exportFields(categories), [categories]);
  const [prefs, setPrefs] = useState<Prefs>(readPrefs);
  const off = new Set(prefs.off);
  const included = fields.filter((f) => f.required || !off.has(f.key));
  const [open, setOpen] = useState<FieldGroup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ filename: string; count: number; missing: number } | null>(null);

  const update = (p: Prefs) => {
    setPrefs(p);
    savePrefs(p);
  };
  const setFormat = (format: ExportFormat) => update({ ...prefs, format });
  const toggle = (keys: string[], on: boolean) => {
    const next = new Set(prefs.off);
    for (const k of keys) {
      if (on) next.delete(k);
      else next.add(k);
    }
    update({ ...prefs, off: [...next] });
  };

  async function run() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await exportTrades(workspace.id, ids, { format: prefs.format, fields: included.map((f) => f.key), day: localDay() }).catch(() => ({ error: "Couldn't reach the server. Check your connection and try again." }) as const);
    setBusy(false);
    if ("error" in r && r.error) return setError(r.error);
    if (!("content" in r) || !r.content || !r.filename) return setError("The export came back empty. Try again.");
    download(r.filename, r.content, prefs.format);
    setDone({ filename: r.filename, count: r.count ?? 0, missing: r.missing ?? 0 });
  }

  const n = ids.length;
  return (
    <>
      <ModalHeader icon={<Download />} color={TRADING_COLOR} eyebrow={workspace.name} title={`Export ${n} trade${n === 1 ? "" : "s"}`} subtitle="Only the selected trades, read fresh from your journal. Nothing is changed." />

      <ModalBody className="space-y-6">
        <AnimatePresence mode="wait" initial={false}>
          {done ? (
            <motion.div key="done" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={FADE} className="flex flex-col items-center gap-3 py-8 text-center" role="status">
              <span className="grid size-12 place-items-center rounded-full bg-[color-mix(in_oklab,var(--trade-win)_16%,transparent)] text-[var(--trade-win)]">
                <CircleCheck className="size-6" />
              </span>
              <div>
                <p className="font-semibold">Downloaded</p>
                <p className="mt-1 break-all text-sm text-muted-foreground">{done.filename}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                {done.count} trade{done.count === 1 ? "" : "s"} from {workspace.name}
                {done.missing > 0 && ` · ${done.missing} no longer existed and were left out`}
              </p>
            </motion.div>
          ) : (
            <motion.div key="form" initial={false} exit={{ opacity: 0 }} transition={FADE} className="space-y-6">
              {/* Format */}
              <fieldset>
                <legend className="mb-2.5 text-sm font-medium">Format</legend>
                <div role="radiogroup" aria-label="Format" className="grid gap-2.5 sm:grid-cols-2">
                  {FORMATS.map(({ id, label, icon: Icon, hint }) => {
                    const on = prefs.format === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setFormat(id)}
                        className={cn("flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors", on ? "border-transparent bg-primary/10 ring-2 ring-[var(--trade-accent)]" : "border-border hover:bg-muted/60")}
                      >
                        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", on ? "bg-[var(--trade-accent)] text-white" : "bg-muted text-muted-foreground")}>
                          <Icon className="size-4" />
                        </span>
                        <span>
                          <span className="block text-sm font-semibold">{label}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Fields */}
              <fieldset>
                <legend className="mb-2.5 flex w-full items-baseline justify-between text-sm font-medium">
                  Fields
                  <span className="text-xs font-normal text-muted-foreground">
                    {included.length} of {fields.length}
                    {prefs.off.length > 0 && (
                      <button type="button" onClick={() => update({ ...prefs, off: [] })} className="ml-2 font-medium text-brand hover:underline">
                        Include all
                      </button>
                    )}
                  </span>
                </legend>
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                  {GROUPS.map((g) => {
                    const mine = fields.filter((f) => f.group === g.id);
                    if (!mine.length) return null;
                    return <Group key={g.id} group={g} fields={mine} off={off} expanded={open === g.id} onExpand={() => setOpen(open === g.id ? null : g.id)} onToggle={toggle} />;
                  })}
                </ul>
                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  Exported as recorded, with results in R. This journal doesn&apos;t record prices, times, position size, fees or money P&amp;L, so those aren&apos;t in the file.
                </p>
              </fieldset>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalBody>

      <ModalFooter error={error}>
        {done ? (
          <ModalButton onClick={() => onOpenChange(false)}>Done</ModalButton>
        ) : (
          <>
            <ModalButton variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </ModalButton>
            <ModalButton accent={TRADING_COLOR} onClick={run} loading={busy} disabled={busy}>
              <Download /> {busy ? "Preparing…" : `Download ${prefs.format.toUpperCase()}`}
            </ModalButton>
          </>
        )}
      </ModalFooter>
    </>
  );
}

/** A group of fields: one switch for the group, and its fields to pick from when expanded */
function Group({
  group,
  fields,
  off,
  expanded,
  onExpand,
  onToggle,
}: {
  group: (typeof GROUPS)[number];
  fields: ExportField[];
  off: Set<string>;
  expanded: boolean;
  onExpand: () => void;
  onToggle: (keys: string[], on: boolean) => void;
}) {
  const optional = fields.filter((f) => !f.required);
  const onCount = fields.filter((f) => f.required || !off.has(f.key)).length;
  const all = onCount === fields.length;
  const none = optional.length > 0 && optional.every((f) => off.has(f.key)) && fields.every((f) => !f.required);
  const locked = optional.length === 0;
  return (
    <li>
      <div className="flex items-center gap-3 px-3.5 py-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={all ? true : none ? false : "mixed"}
          aria-label={`Include ${group.label}`}
          disabled={locked}
          onClick={() => onToggle(optional.map((f) => f.key), !all)}
          className={cn("grid size-5 shrink-0 place-items-center rounded-md border transition-colors disabled:opacity-60", all || !none ? "border-transparent bg-[var(--trade-accent)] text-white" : "border-border")}
        >
          {locked ? <Lock className="size-3" /> : all ? <Check className="size-3.5" /> : !none ? <span className="h-0.5 w-2.5 rounded-full bg-white" /> : null}
        </button>
        <button type="button" onClick={onExpand} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{group.label}</span>
            <span className="block truncate text-xs text-muted-foreground">{group.hint}</span>
          </span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {onCount}/{fields.length}
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={FADE} className="overflow-hidden">
            <div className="flex flex-wrap gap-1.5 px-3.5 pb-3.5 pl-[3.25rem]">
              {fields.map((f) => {
                const on = f.required || !off.has(f.key);
                return (
                  <button
                    key={f.key}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={f.required}
                    title={f.required ? "Always included" : f.description}
                    onClick={() => onToggle([f.key], !on)}
                    className={cn("inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs transition-colors disabled:opacity-70", on ? "border-transparent bg-primary/12 font-medium text-foreground" : "border-border text-muted-foreground hover:text-foreground")}
                  >
                    {f.required ? <Lock className="size-3" /> : on && <Check className="size-3" />}
                    {f.label}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
