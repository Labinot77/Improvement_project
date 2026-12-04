"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Check, ListFilter, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Modal, ModalBody, ModalHeader, modalField } from "@/app/components/Modal";
import { OPTION_FIELDS, OPTION_FIELD_KEYS, TRADING_COLOR } from "@/constants/trading";
import { addOption, editOption, moveOptions, removeOption } from "@/app/trading/actions/main";
import { cn } from "@/lib/utils";
import type { OptionField, TradeOption, TradeOptions } from "@/types/trading";

/** Edit the dropdown lists: add, rename (updates past trades too), reorder, remove */
export function OptionsDrawer({ open, onOpenChange, options }: { open: boolean; onOpenChange: (o: boolean) => void; options: TradeOptions }) {
  const [field, setField] = useState<OptionField>("confluence");
  const list = options[field];
  return (
    <Modal open={open} onOpenChange={onOpenChange} size="md">
      <ModalHeader icon={<ListFilter />} color={TRADING_COLOR} title="Trade options" subtitle="The choices in the trade form. Renaming also updates your past trades." />
      <ModalBody className="space-y-4">
        <div role="tablist" aria-label="List" className="flex flex-wrap gap-1.5">
          {OPTION_FIELD_KEYS.map((f) => (
            <button
              key={f}
              role="tab"
              type="button"
              aria-selected={field === f}
              onClick={() => setField(f)}
              className={cn(
                "h-8 rounded-lg px-3 text-sm transition-colors",
                field === f ? "bg-foreground text-background" : "bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              {OPTION_FIELDS[f].plural} <span className="tabular-nums opacity-60">{options[f].length}</span>
            </button>
          ))}
        </div>
        <OptionList key={field} field={field} list={list} />
      </ModalBody>
    </Modal>
  );
}

function OptionList({ field, list }: { field: OptionField; list: TradeOption[] }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<string[] | null>(null); // optimistic order
  const [hidden, setHidden] = useState<string[]>([]); // optimistic deletes
  const items = (order ? order.map((id) => list.find((o) => o.id === id)).filter((o): o is TradeOption => !!o) : list).filter((o) => !hidden.includes(o.id));

  async function run(p: Promise<{ error?: string }>) {
    setBusy(true);
    const res = await p.catch(() => ({ error: "Couldn't reach the server." }));
    setBusy(false);
    if (res.error) toast.error(res.error);
    return !res.error;
  }

  async function move(i: number, dir: -1 | 1) {
    const ids = items.map((o) => o.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setOrder(ids);
    if (!(await run(moveOptions(ids)))) setOrder(null);
  }

  return (
    <div className="space-y-3">
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (text.trim() && (await run(addOption(field, text)))) setText("");
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder={`Add a ${OPTION_FIELDS[field].label.toLowerCase()}…`} aria-label={`New ${OPTION_FIELDS[field].label}`} className={modalField} />
        <button type="submit" disabled={busy || !text.trim()} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-foreground/[0.06] px-3 text-sm font-medium hover:bg-foreground/10 disabled:opacity-50">
          <Plus className="size-4" /> Add
        </button>
      </form>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">No options yet. Add the ones you use.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {items.map((o, i) => (
            <OptionRow
              key={o.id}
              option={o}
              first={i === 0}
              last={i === items.length - 1}
              onMove={(dir) => move(i, dir)}
              onRename={(v) => run(editOption(o.id, v))}
              onDelete={async () => {
                setHidden((h) => [...h, o.id]);
                if (!(await run(removeOption(o.id)))) setHidden((h) => h.filter((x) => x !== o.id));
              }}
            />
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">Removing an option only takes it out of the form. Trades that used it keep it.</p>
    </div>
  );
}

function OptionRow({ option, first, last, onMove, onRename, onDelete }: { option: TradeOption; first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onRename: (v: string) => Promise<boolean>; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(option.value);
  const btn = "grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30";
  return (
    <li className="flex items-center gap-1 px-2 py-1.5">
      {editing ? (
        <form
          className="flex flex-1 items-center gap-1"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!v.trim() || v.trim() === option.value) return setEditing(false);
            if (await onRename(v)) setEditing(false);
          }}
        >
          <input autoFocus value={v} maxLength={60} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(false))} aria-label="Option name" className={cn(modalField, "h-8")} />
          <button type="submit" className={btn} aria-label="Save name">
            <Check className="size-4" />
          </button>
          <button type="button" onClick={() => (setV(option.value), setEditing(false))} className={btn} aria-label="Cancel">
            <X className="size-4" />
          </button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate px-1 text-sm">{option.value}</span>
          <button type="button" disabled={first} onClick={() => onMove(-1)} className={btn} aria-label={`Move ${option.value} up`}>
            <ArrowUp className="size-4" />
          </button>
          <button type="button" disabled={last} onClick={() => onMove(1)} className={btn} aria-label={`Move ${option.value} down`}>
            <ArrowDown className="size-4" />
          </button>
          <button type="button" onClick={() => setEditing(true)} className={btn} aria-label={`Rename ${option.value}`}>
            <Pencil className="size-4" />
          </button>
          <button type="button" onClick={onDelete} className={cn(btn, "hover:text-destructive")} aria-label={`Remove ${option.value}`}>
            <Trash2 className="size-4" />
          </button>
        </>
      )}
    </li>
  );
}
