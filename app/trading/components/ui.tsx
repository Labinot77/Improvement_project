"use client";

import { useState, type ReactNode } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { OUTCOME_META, fmtR } from "@/constants/trading";
import { addOption } from "@/app/trading/actions/main";
import { cn } from "@/lib/utils";
import type { OptionField, Outcome } from "@/types/trading";

/** W / L / BE pill */
export function OutcomeBadge({ outcome, className }: { outcome: Outcome; className?: string }) {
  const m = OUTCOME_META[outcome];
  return (
    <span
      className={cn("inline-flex h-5 min-w-7 items-center justify-center rounded-md px-1.5 text-2xs font-semibold", className)}
      style={{ background: `color-mix(in oklab, ${m.color} 16%, transparent)`, color: m.color }}
      title={m.label}
    >
      {m.short}
    </span>
  );
}

/** "+2.5R" in green, "-1R" in red, "0R" muted */
export function RValue({ r, className, digits }: { r: number | null | undefined; className?: string; digits?: number }) {
  const color = r == null || r === 0 ? undefined : r > 0 ? "var(--trade-win)" : "var(--trade-loss)";
  return (
    <span className={cn("tabular-nums", r === 0 && "text-muted-foreground", className)} style={color ? { color } : undefined}>
      {fmtR(r, digits)}
    </span>
  );
}

/** A row of toggle chips (single or multi select). Long lists wrap. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  multi = false,
  label,
  color,
  render,
  allowEmpty = true,
}: {
  options: readonly T[];
  value: T | T[] | null;
  onChange: (v: T | T[] | null) => void;
  multi?: boolean;
  label: string;
  color?: (v: T) => string | undefined;
  render?: (v: T) => ReactNode;
  allowEmpty?: boolean;
}) {
  const selected = (v: T) => (multi ? ((value as T[]) ?? []).includes(v) : value === v);
  function toggle(v: T) {
    if (multi) {
      const cur = (value as T[]) ?? [];
      onChange(cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
    } else onChange(value === v && allowEmpty ? null : v);
  }
  return (
    <div role={multi ? "group" : "radiogroup"} aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((v) => {
        const on = selected(v);
        const c = color?.(v) ?? "var(--trade-accent)";
        return (
          <button
            key={v}
            type="button"
            role={multi ? "checkbox" : "radio"}
            aria-checked={on}
            onClick={() => toggle(v)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors",
              on ? "border-transparent font-medium text-foreground" : "border-border text-muted-foreground hover:border-foreground/20 hover:text-foreground",
            )}
            style={on ? { background: `color-mix(in oklab, ${c} 16%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${c} 50%, transparent)` } : undefined}
          >
            {multi && on && <Check className="size-3.5" style={{ color: c }} />}
            {render ? render(v) : v}
          </button>
        );
      })}
    </div>
  );
}

/** Chips from the user's own list + a "+" to add a new value on the spot */
export function OptionChips({
  field,
  label,
  options,
  value,
  onChange,
  multi = false,
}: {
  field: OptionField;
  label: string;
  options: string[];
  value: string | string[] | null;
  onChange: (v: string | string[] | null) => void;
  multi?: boolean;
}) {
  const [extra, setExtra] = useState<string[]>([]); // added here, before the page refreshes its list
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  // Values already on a trade but no longer in the list still show, so editing never loses them
  const current = multi ? ((value as string[]) ?? []) : value ? [value as string] : [];
  const all = [...new Set([...options, ...extra, ...current])];

  async function add() {
    const v = text.trim();
    if (!v) return setAdding(false);
    const existing = all.find((o) => o.toLowerCase() === v.toLowerCase());
    if (existing) {
      onChange(multi ? [...new Set([...current, existing])] : existing);
      setText("");
      return setAdding(false);
    }
    setBusy(true);
    const res = await addOption(field, v).catch(() => ({ error: "Couldn't add it." }));
    setBusy(false);
    if (res.error) return void toast.error(res.error);
    setExtra((e) => [...e, v]);
    onChange(multi ? [...current, v] : v);
    setText("");
    setAdding(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {all.length > 0 && <Chips label={label} options={all} value={value} onChange={onChange} multi={multi} />}
      {adding ? (
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            add();
          }}
        >
          <input
            autoFocus
            value={text}
            maxLength={60}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => !text.trim() && setAdding(false)}
            onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setAdding(false))}
            placeholder={`New ${label.toLowerCase()}`}
            aria-label={`New ${label.toLowerCase()}`}
            className="h-9 w-40 rounded-lg border border-input bg-background px-3 text-sm focus-visible:border-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
          />
          <button type="submit" disabled={busy} className="h-9 rounded-lg bg-foreground/[0.06] px-3 text-sm font-medium hover:bg-foreground/10 disabled:opacity-50">
            {busy ? "…" : "Add"}
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-dashed border-border px-2.5 text-sm text-muted-foreground hover:border-foreground/25 hover:text-foreground"
          aria-label={`Add a ${label.toLowerCase()} option`}
          title={`Add a ${label.toLowerCase()} option`}
        >
          <Plus className="size-3.5" />
          {all.length === 0 && "Add"}
        </button>
      )}
    </div>
  );
}

/** Small labelled number */
export function Metric({ label, value, hint, className }: { label: ReactNode; value: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums leading-tight">{value}</p>
      {hint && <p className="mt-0.5 truncate text-2xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toFixed(1).replace(/\.0$/, "")}%`);
