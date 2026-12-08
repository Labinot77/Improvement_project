"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { KIND_META } from "@/constants/calendar";
import { EXPAND } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { CalendarKind } from "@/types/calendar";

/* Building blocks of the calendar's day drawer (DayDrawer, TradesSection). */

export const ROW = "flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50";
export const ICON_BTN = "grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

/** A collapsible section. Empty sections are a single compact row with an add action. */
export function Section({
  kind,
  icon,
  title,
  count,
  addLabel,
  onAdd,
  empty,
  tag,
  alwaysFull,
  extraAction,
  children,
}: {
  kind: CalendarKind;
  icon: ReactNode;
  title: string;
  /** Small label next to the title ("Must do" / "Flexible") */
  tag?: ReactNode;
  /** Render the full card even when empty (e.g. while adding inline) */
  alwaysFull?: boolean;
  /** A second add button next to the main one */
  extraAction?: ReactNode;
  count: number;
  addLabel: string;
  onAdd: () => void;
  empty: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const color = KIND_META[kind].color;

  if (!count && !alwaysFull)
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-3 py-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-4" style={{ color, background: `color-mix(in oklab, ${color} 14%, transparent)` }}>
          {icon}
        </span>
        <span className="min-w-0 flex-1 text-sm text-muted-foreground">{empty}</span>
        {extraAction}
        <button type="button" onClick={onAdd} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-brand transition-colors hover:bg-muted">
          <Plus className="size-3.5" /> {addLabel}
        </button>
      </div>
    );

  return (
    <section className="rounded-xl border border-border bg-card">
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-4" style={{ color, background: `color-mix(in oklab, ${color} 14%, transparent)` }}>
            {icon}
          </span>
          <span className="text-md font-semibold">{title}</span>
          {tag}
          <span className="text-sm tabular-nums text-muted-foreground">{count}</span>
          <ChevronDown className={cn("ml-auto size-4 text-muted-foreground transition-transform", !open && "-rotate-90")} />
        </button>
        {extraAction}
        <button type="button" onClick={onAdd} className={ICON_BTN} aria-label={addLabel} data-touch>
          <Plus className="size-4" />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div {...EXPAND} className="overflow-hidden">
            <div className="px-1.5 pb-2">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function Stat({ label, value, color }: { label: string; value: ReactNode; color: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2.5">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="size-1.5 rounded-full" style={{ background: color }} />
        {label}
      </p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

export function RowMenu({ label, onEdit, onDelete, extra }: { label: string; onEdit: () => void; onDelete: () => void; extra?: ReactNode }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" className={ICON_BTN} aria-label={`Actions for ${label}`} data-touch>
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44 rounded-xl border-border bg-popover p-1 shadow-pop">
        <DropdownMenuItem onSelect={onEdit} className="gap-2.5 rounded-lg py-2">
          <Pencil className="size-4 text-muted-foreground" /> Edit
        </DropdownMenuItem>
        {extra}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onDelete} variant="destructive" className="gap-2.5 rounded-lg py-2">
          <Trash2 className="size-4" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Tag({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span
      className={cn("rounded-full px-1.5 py-px text-2xs font-medium", !color && "bg-muted text-muted-foreground")}
      style={color ? { background: `color-mix(in oklab, ${color} 18%, transparent)`, color } : undefined}
    >
      {children}
    </span>
  );
}
