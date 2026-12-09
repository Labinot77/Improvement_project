"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Check, ChevronRight, Hash, ListFilter, Palette, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "@/lib/toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ModalBody, ModalButton, ModalFooter, ModalHeader, modalField, useAutoFocus } from "@/app/components/Modal";
import { Skeleton } from "@/components/ui/skeleton";
import { notifyTradeConfigChanged, useTradeConfig } from "./useTradeConfig";
import { useModal } from "@/providers/Modalprovider";
import { OPTION_COLORS, OPTION_COLOR_KEYS, OUTCOME_META, OUTCOME_PLURAL, SECTIONS, SECTION_META, TRADING_COLOR, optionColor } from "@/constants/trading";
import { addCategory, addOption, editCategory, editOption, moveCategories, moveOptions, optionUsage, removeCategory, removeOption, renumberTrades } from "@/app/trading/actions/main";
import { cn } from "@/lib/utils";
import type { FormSection, Outcome, TradeCategory, TradeConfig, TradeOption } from "@/types/trading";

/*
 * Trade properties: every category in the trade form and its options, in one place.
 * Categories: add, rename, single/multiple choice, form section, which outcomes they apply to, reorder, archive.
 * Options: add, rename, colour, reorder, archive (if trades use them) or delete (if none do).
 */

type Result = { error?: string; savedAt?: number };
const BTN = "grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30";
const SEG = "h-8 flex-1 rounded-md px-2 text-sm transition-colors";

// Run a change; on failure say what went wrong, on success let every open form reload
async function run(p: Promise<Result>) {
  const res: Result = await p.catch(() => ({ error: "Couldn't reach the server." }));
  if (res.error) toast.error(res.error);
  else notifyTradeConfigChanged(res.savedAt);
  return !res.error;
}

/*
 * How many trades use each option (decides "delete" vs "archive"). Fetched once per version of
 * the categories and shared by the stacked drawers, so the list and a category page don't both ask.
 */
let usageFor: TradeConfig | null = null;
let usageRequest: Promise<Record<string, number> | null> | null = null;

function fetchUsage(config: TradeConfig | null) {
  if (!usageRequest || usageFor !== config) {
    usageFor = config;
    usageRequest = optionUsage()
      .then((r) => (r.error ? null : (r.usage ?? {})))
      .catch(() => null);
  }
  return usageRequest;
}

function useOptionUsage(config: TradeConfig | null) {
  const [usage, setUsage] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    let live = true;
    fetchUsage(config).then((u) => live && u && setUsage(u));
    return () => {
      live = false;
    };
  }, [config]);
  return usage;
}

function Loading({ error }: { error: string | null }) {
  return error ? <p className="text-sm text-destructive">{error}</p> : <>{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</>;
}

type DrawerProps = { open?: boolean; onOpenChange: (o: boolean) => void };

/*
 * Trade properties is three drawers from the modal provider, stacked like everything else:
 *   trade_options       the category list (this one)
 *   trade_category      one category: settings and options (opens on top of the list)
 *   trade_category_new  a new category (opens on top; becomes its category drawer once saved)
 * The list stays open underneath, keeping its scroll position. All three read the shared
 * categories (useTradeConfig), which reload for everyone when any of them changes something.
 */
export function OptionsDrawer() {
  const { config, error } = useTradeConfig();
  const usage = useOptionUsage(config);
  const { open } = useModal();
  return (
    <>
      <ModalHeader
        icon={<ListFilter />}
        color={TRADING_COLOR}
        title="Trade properties"
        subtitle={config ? `For ${config.workspace.name}. Each workspace has its own; add your own as your strategy changes.` : "The categories in your trade form."}
      />
      <ModalBody className="space-y-5">
        {!config ? (
          <Loading error={error} />
        ) : (
          <CategoryList config={config} usage={usage} onOpen={(id) => open("trade_category", { categoryId: id })} onNew={() => open("trade_category_new", {})} />
        )}
      </ModalBody>
    </>
  );
}

/** One category: its settings and options */
export function CategoryDrawer({ categoryId, onOpenChange }: DrawerProps & { categoryId: string }) {
  const { config, error } = useTradeConfig();
  const usage = useOptionUsage(config);
  const category = config?.categories.find((c) => c.id === categoryId) ?? null;
  return (
    <>
      <ModalHeader icon={<ListFilter />} color={TRADING_COLOR} eyebrow="Trade properties" title={category?.name ?? "Category"} subtitle="Options in this category. Renaming one relabels every trade that uses it." />
      <ModalBody className="space-y-5">
        {!config ? (
          <Loading error={error} />
        ) : category ? (
          <CategoryDetail category={category} config={config} usage={usage} onBack={() => onOpenChange(false)} />
        ) : (
          <p className="text-sm text-muted-foreground">This category no longer exists.</p>
        )}
      </ModalBody>
    </>
  );
}

/** Create a category; once saved, its own drawer replaces this one so you can add options */
export function NewCategoryDrawer({ onOpenChange }: DrawerProps) {
  const { open } = useModal();
  const { config } = useTradeConfig();
  const autoFocus = useAutoFocus();
  const [name, setName] = useState("");
  const [s, setS] = useState<Settings>({ multi: false, section: "analysis", outcomeOnly: null });
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !config) return;
    setBusy(true);
    const res = await addCategory(config.workspace.id, { name, ...s }).catch(() => ({ error: "Couldn't reach the server.", id: undefined }));
    setBusy(false);
    if (res.error || !res.id) return void toast.error(res.error ?? "Couldn't add the category.");
    notifyTradeConfigChanged();
    onOpenChange(false);
    open("trade_category", { categoryId: res.id });
  }

  return (
    <>
      <ModalHeader icon={<Plus />} color={TRADING_COLOR} eyebrow="Trade properties" title="New category" subtitle="Name it and choose how it works. You'll add its options next." />
      <ModalBody>
        <form id="new-category" className="space-y-5" onSubmit={create}>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted-foreground">Name</span>
            <input autoFocus={autoFocus} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Market condition" className={modalField} />
          </label>
          <SettingsFields value={s} onChange={(p) => setS((x) => ({ ...x, ...p }))} />
        </form>
      </ModalBody>
      {/* In the footer, like every form, so it stays above the keyboard on phones */}
      <ModalFooter>
        <ModalButton variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </ModalButton>
        <ModalButton type="submit" form="new-category" loading={busy} disabled={!name.trim()}>
          {busy ? "Adding…" : "Add category"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}

/* --------------------------------- Category list --------------------------------- */

function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  return (
    <span className="inline-flex h-5 items-center rounded-md px-1.5 text-2xs font-medium" style={{ background: `color-mix(in oklab, ${tone ?? "var(--muted-foreground)"} 14%, transparent)`, color: tone }}>
      {children}
    </span>
  );
}

function CategoryBadges({ c }: { c: TradeCategory }) {
  return (
    <span className="flex flex-wrap gap-1">
      <Badge tone={c.multi ? TRADING_COLOR : undefined}>{c.multi ? "Multiple choice" : "Single choice"}</Badge>
      {c.outcomeOnly && <Badge tone={OUTCOME_META[c.outcomeOnly].color}>{OUTCOME_PLURAL[c.outcomeOnly]} only</Badge>}
      <Badge>{SECTION_META[c.section].short}</Badge>
    </span>
  );
}

function CategoryList({ config, usage, onOpen, onNew }: { config: TradeConfig; usage: Record<string, number> | null; onOpen: (id: string) => void; onNew: () => void }) {
  const [order, setOrder] = useState<string[] | null>(null);
  const modal = useModal();
  const active = config.categories.filter((c) => !c.archived);
  const archived = config.categories.filter((c) => c.archived);
  const list = order ? order.map((id) => active.find((c) => c.id === id)).filter((c): c is TradeCategory => !!c) : active;

  async function move(i: number, dir: -1 | 1) {
    const ids = list.map((c) => c.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setOrder(ids);
    // Archived categories keep their place after the active ones
    if (!(await run(moveCategories([...ids, ...archived.map((c) => c.id)])))) setOrder(null);
  }

  const optionCount = (c: TradeCategory) => config.options.filter((o) => o.categoryId === c.id && !o.archived).length;
  const tradeCount = (c: TradeCategory) => (usage ? config.options.filter((o) => o.categoryId === c.id).reduce((a, o) => a + (usage[o.id] ?? 0), 0) : null);

  return (
    <>
      <button
        type="button"
        onClick={onNew}
        className="flex w-full items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-left text-sm font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
      >
        <span className="grid size-8 place-items-center rounded-lg bg-muted">
          <Plus className="size-4" />
        </span>
        New category
        <span className="ml-auto text-xs font-normal">e.g. Market condition, Timeframe, Emotion</span>
      </button>

      <ul className="divide-y divide-border rounded-xl border border-border">
        {list.map((c, i) => (
          <li key={c.id} className="flex items-center gap-1 pr-2">
            <button type="button" onClick={() => onOpen(c.id)} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{c.name}</span>
                <span className="mt-1 block">
                  <CategoryBadges c={c} />
                </span>
              </span>
              <span className="shrink-0 text-right text-xs text-muted-foreground">
                <span className="block tabular-nums">
                  {optionCount(c)} option{optionCount(c) === 1 ? "" : "s"}
                </span>
                {tradeCount(c) != null && <span className="block tabular-nums">{tradeCount(c)} uses</span>}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
            <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className={BTN} aria-label={`Move ${c.name} up`}>
              <ArrowUp className="size-4" />
            </button>
            <button type="button" disabled={i === list.length - 1} onClick={() => move(i, 1)} className={BTN} aria-label={`Move ${c.name} down`}>
              <ArrowDown className="size-4" />
            </button>
          </li>
        ))}
      </ul>

      {archived.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Archived categories · hidden from the form, kept on past trades</p>
          <ul className="divide-y divide-border rounded-xl border border-dashed border-border">
            {archived.map((c) => (
              <li key={c.id} className="flex items-center gap-2 px-4 py-2.5">
                <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 truncate text-left text-sm text-muted-foreground hover:text-foreground">
                  {c.name}
                </button>
                <button type="button" onClick={() => run(editCategory(c.id, { archived: false }))} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium hover:bg-muted">
                  <ArchiveRestore className="size-3.5" /> Restore
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Trade numbers */}
      <div className="rounded-xl border border-border p-4">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <Hash className="size-4 text-muted-foreground" /> Trade numbers
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Each trade gets the next number when you save it, and keeps it when trades are edited or deleted. If you add older trades later, you can number everything again in date order.
        </p>
        <button
          type="button"
          onClick={() =>
            modal.open("confirm", {
              title: `Renumber every ${config.workspace.name} trade by date?`,
              description: "Your oldest trade becomes #1 and the rest follow in date order. Any batches you've noted by number (like #1–20) may then hold different trades.",
              confirmLabel: "Renumber",
              onConfirm: async () => {
                const res = await renumberTrades(config.workspace.id).catch(() => ({ error: "Couldn't reach the server.", count: 0 }));
                if (res.error) toast.error(res.error);
              },
            })
          }
          className="mt-3 h-9 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted"
        >
          Renumber by date
        </button>
      </div>
    </>
  );
}

/* ------------------------------ Category settings ------------------------------ */

type Settings = { multi: boolean; section: FormSection; outcomeOnly: Outcome | null };

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex rounded-lg bg-muted p-0.5">
        {options.map((o) => (
          <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)} className={cn(SEG, value === o.v ? "bg-card font-medium text-foreground shadow-card" : "text-muted-foreground hover:text-foreground")}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function SettingsFields({ value, onChange }: { value: Settings; onChange: (patch: Partial<Settings>) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Segmented
        label="Choices per trade"
        value={value.multi ? "multi" : "single"}
        options={[
          { v: "single", label: "One" },
          { v: "multi", label: "Several" },
        ]}
        onChange={(v) => onChange({ multi: v === "multi" })}
      />
      <Segmented
        label="Show for"
        value={value.outcomeOnly ?? "all"}
        options={[
          { v: "all", label: "All" },
          { v: "win", label: "Wins" },
          { v: "loss", label: "Losses" },
          { v: "be", label: "BE" },
        ]}
        onChange={(v) => onChange({ outcomeOnly: v === "all" ? null : (v as Outcome) })}
      />
      <div className="sm:col-span-2">
        <Segmented label="Form section" value={value.section} options={SECTIONS.map((s) => ({ v: s, label: SECTION_META[s].short }))} onChange={(v) => onChange({ section: v })} />
      </div>
    </div>
  );
}

/* ------------------------------- Category detail ------------------------------- */

function CategoryDetail({ category: c, config, usage, onBack }: { category: TradeCategory; config: TradeConfig; usage: Record<string, number> | null; onBack: () => void }) {
  const modal = useModal();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(c.name);
  const options = config.options.filter((o) => o.categoryId === c.id);
  const active = options.filter((o) => !o.archived);
  const archived = options.filter((o) => o.archived);
  const uses = usage ? options.reduce((a, o) => a + (usage[o.id] ?? 0), 0) : null;

  const save = (patch: Partial<Settings & { name: string; archived: boolean }>) => run(editCategory(c.id, patch));

  // A setting shows as chosen the moment you tap it. Each choice remembers what was saved when
  // you tapped; once the saved categories move on from that, they're shown again. If saving
  // fails, the choice is dropped.
  const current: Settings = { multi: c.multi, section: c.section, outcomeOnly: c.outcomeOnly };
  const [chosen, setChosen] = useState<{ [K in keyof Settings]?: { value: Settings[K]; from: Settings[K] } }>({});
  const settings: Settings = { ...current };
  for (const k of Object.keys(chosen) as (keyof Settings)[]) {
    const pick = chosen[k];
    if (pick && current[k] === pick.from) (settings as Record<keyof Settings, unknown>)[k] = pick.value;
  }
  async function change(patch: Partial<Settings>) {
    const keys = Object.keys(patch) as (keyof Settings)[];
    setChosen((p) => ({ ...p, ...Object.fromEntries(keys.map((k) => [k, { value: patch[k], from: current[k] }])) }));
    if (!(await save(patch))) setChosen((p) => Object.fromEntries(Object.entries(p).filter(([k]) => !keys.includes(k as keyof Settings))));
  }

  return (
    <>
      {/* Name */}
      {renaming ? (
        <form
          className="flex items-center gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim() || name.trim() === c.name) return setRenaming(false);
            if (await save({ name })) setRenaming(false);
          }}
        >
          <input autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setRenaming(false))} aria-label="Category name" className={modalField} />
          <button type="submit" className={BTN} aria-label="Save name">
            <Check className="size-4" />
          </button>
          <button type="button" onClick={() => (setName(c.name), setRenaming(false))} className={BTN} aria-label="Cancel">
            <X className="size-4" />
          </button>
        </form>
      ) : (
        // The name is in the drawer header; here just its status and the rename action
        <div className="-mt-2 flex items-center gap-2">
          {c.archived && <Badge>Archived</Badge>}
          <button type="button" onClick={() => setRenaming(true)} className="-ml-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            <Pencil className="size-3.5" /> Rename category
          </button>
        </div>
      )}

      <SettingsFields value={settings} onChange={(p) => void change(p)} />
      <p className="-mt-2 text-xs text-muted-foreground">
        {settings.multi ? "Trades can have several of these." : "One per trade. Trades saved with several before keep them until you edit them."}
      </p>

      {/* Options */}
      <div className="space-y-3">
        <p className="text-sm font-semibold">
          Options <span className="font-normal text-muted-foreground">· {active.length}</span>
        </p>
        <AddOption categoryId={c.id} label={c.name} />
        {active.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">No options yet. Add the ones you use.</p>
        ) : (
          <OptionList options={active} usage={usage} />
        )}
      </div>

      {archived.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Archived · out of the form, still shown on the trades that used them</p>
          <ul className="divide-y divide-border rounded-xl border border-dashed border-border">
            {archived.map((o) => (
              <li key={o.id} className="flex items-center gap-2 px-3 py-2">
                <span className="size-2.5 shrink-0 rounded-full opacity-60" style={{ background: optionColor(o.color) }} />
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{o.value}</span>
                <UsageCount n={usage?.[o.id]} />
                <button type="button" onClick={() => run(editOption(o.id, { archived: false }))} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium hover:bg-muted">
                  <ArchiveRestore className="size-3.5" /> Restore
                </button>
                {usage && !usage[o.id] && (
                  <button type="button" onClick={() => run(removeOption(o.id))} className={cn(BTN, "hover:text-destructive")} aria-label={`Delete ${o.value}`}>
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Archive / delete the category */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        {c.archived ? (
          <button type="button" onClick={() => save({ archived: false })} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted">
            <ArchiveRestore className="size-4" /> Restore category
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              modal.open("confirm", {
                title: `Archive ${c.name}?`,
                description: "It leaves the trade form and the filters for new trades. Past trades keep their values, and you can restore it any time.",
                confirmLabel: "Archive",
                onConfirm: async () => {
                  if (await save({ archived: true })) onBack();
                },
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted"
          >
            <Archive className="size-4" /> Archive category
          </button>
        )}
        {uses === 0 && (
          <button
            type="button"
            onClick={() =>
              modal.open("confirm", {
                title: `Delete ${c.name}?`,
                description: `No trade uses it, so nothing is lost. Its ${options.length} option${options.length === 1 ? "" : "s"} go too.`,
                confirmLabel: "Delete",
                destructive: true,
                onConfirm: async () => {
                  if (await run(removeCategory(c.id))) onBack();
                },
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="size-4" /> Delete
          </button>
        )}
        {uses != null && uses > 0 && <p className="text-xs text-muted-foreground">Used {uses} time{uses === 1 ? "" : "s"} on trades, so it can be archived but not deleted.</p>}
      </div>
    </>
  );
}

function UsageCount({ n }: { n: number | undefined }) {
  if (n == null) return null;
  return <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{n ? `${n} trade${n === 1 ? "" : "s"}` : "unused"}</span>;
}

/* ------------------------------------ Options ------------------------------------ */

function ColorPicker({ value, onChange, label }: { value: string | null; onChange: (c: string | null) => void; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={BTN} aria-label={`Colour for ${label}`} title="Colour">
          {value ? <span className="size-4 rounded-full ring-2 ring-card" style={{ background: optionColor(value) }} /> : <Palette className="size-4" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 rounded-xl p-3">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Colour</p>
        <div className="grid grid-cols-6 gap-1.5">
          <button
            type="button"
            onClick={() => (onChange(null), setOpen(false))}
            className={cn("grid size-7 place-items-center rounded-full border border-border text-muted-foreground", !value && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}
            aria-label="No colour"
            title="None"
          >
            <X className="size-3.5" />
          </button>
          {OPTION_COLOR_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => (onChange(k), setOpen(false))}
              className={cn("size-7 rounded-full", value === k && "ring-2 ring-foreground ring-offset-2 ring-offset-card")}
              style={{ background: OPTION_COLORS[k].value }}
              aria-label={OPTION_COLORS[k].label}
              title={OPTION_COLORS[k].label}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function AddOption({ categoryId, label }: { categoryId: string; label: string }) {
  const [text, setText] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        const ok = await run(addOption(categoryId, text, color));
        setBusy(false);
        if (ok) {
          setText("");
          setColor(null);
        }
      }}
    >
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder={`Add to ${label.toLowerCase()}…`} aria-label={`New ${label} option`} className={modalField} />
      <ColorPicker value={color} onChange={setColor} label="the new option" />
      <button type="submit" disabled={busy || !text.trim()} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-foreground/[0.06] px-3 text-sm font-medium hover:bg-foreground/10 disabled:opacity-50">
        <Plus className="size-4" /> Add
      </button>
    </form>
  );
}

function OptionList({ options, usage }: { options: TradeOption[]; usage: Record<string, number> | null }) {
  const [order, setOrder] = useState<string[] | null>(null); // optimistic order
  const items = order ? order.map((id) => options.find((o) => o.id === id)).filter((o): o is TradeOption => !!o) : options;

  async function move(i: number, dir: -1 | 1) {
    const ids = items.map((o) => o.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setOrder(ids);
    if (!(await run(moveOptions(ids)))) setOrder(null);
  }

  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {items.map((o, i) => (
        <OptionRow key={o.id} option={o} uses={usage?.[o.id]} known={!!usage} first={i === 0} last={i === items.length - 1} onMove={(d) => move(i, d)} />
      ))}
    </ul>
  );
}

function OptionRow({ option: o, uses, known, first, last, onMove }: { option: TradeOption; uses: number | undefined; known: boolean; first: boolean; last: boolean; onMove: (d: -1 | 1) => void }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(o.value);
  const used = (uses ?? 0) > 0;

  if (editing)
    return (
      <li className="px-2 py-1.5">
        <form
          className="flex items-center gap-1"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!v.trim() || v.trim() === o.value) return setEditing(false);
            if (await run(editOption(o.id, { value: v }))) setEditing(false);
          }}
        >
          <input autoFocus value={v} maxLength={60} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(false))} aria-label="Option name" className={cn(modalField, "h-8")} />
          <button type="submit" className={BTN} aria-label="Save name">
            <Check className="size-4" />
          </button>
          <button type="button" onClick={() => (setV(o.value), setEditing(false))} className={BTN} aria-label="Cancel">
            <X className="size-4" />
          </button>
        </form>
        {used && <p className="px-1 pt-1 text-2xs text-muted-foreground">The new name shows on all {uses} trades that use it.</p>}
      </li>
    );

  return (
    <li className="flex items-center gap-0.5 px-2 py-1.5">
      <ColorPicker value={o.color} onChange={(color) => run(editOption(o.id, { color }))} label={o.value} />
      <span className="min-w-0 flex-1 truncate px-1 text-sm">{o.value}</span>
      <UsageCount n={known ? (uses ?? 0) : undefined} />
      <button type="button" disabled={first} onClick={() => onMove(-1)} className={BTN} aria-label={`Move ${o.value} up`}>
        <ArrowUp className="size-4" />
      </button>
      <button type="button" disabled={last} onClick={() => onMove(1)} className={BTN} aria-label={`Move ${o.value} down`}>
        <ArrowDown className="size-4" />
      </button>
      <button type="button" onClick={() => setEditing(true)} className={BTN} aria-label={`Rename ${o.value}`}>
        <Pencil className="size-4" />
      </button>
      {known && !used ? (
        <button type="button" onClick={() => run(removeOption(o.id))} className={cn(BTN, "hover:text-destructive")} aria-label={`Delete ${o.value}`} title="Delete (no trade uses it)">
          <Trash2 className="size-4" />
        </button>
      ) : (
        <button type="button" disabled={!known} onClick={() => run(editOption(o.id, { archived: true }))} className={BTN} aria-label={`Archive ${o.value}`} title="Archive (trades use it)">
          <Archive className="size-4" />
        </button>
      )}
    </li>
  );
}
