"use client";

import { useTransition } from "react";
import { CandlestickChart, Check, ChevronDown, Loader2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useModal } from "@/providers/Modalprovider";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { switchWorkspace } from "@/app/trading/actions/main";
import { useShareTradeConfig } from "@/app/trading/components/useTradeConfig";
import { OUTCOME_META } from "@/constants/trading";
import { ROW, Section, Tag } from "./DaySection";
import { useCalendar } from "./useCalendarStore";
import type { Trade } from "@/types/trading";

/** "+2.5R", "−1R", "0R" */
export const fmtR = (r: number) => `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(Math.round(r * 100) / 100)}R`;

/**
 * The day's trades, from the active trading workspace only (switchable here; the Trading page
 * follows). They're the trades themselves: opening one edits it, and changes show here at once.
 * The trade model has no entry or exit times, so those aren't shown.
 */
export function TradesSection({ date, trades }: { date: string; trades: Trade[] }) {
  const { data } = useCalendar();
  const { open } = useModal();
  const trading = data.trading;
  // The trade form reads the active workspace's properties from here: no extra request
  useShareTradeConfig(trading?.config ?? null);
  const [switching, startSwitch] = useTransition();

  if (!trading)
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
        <CandlestickChart className="size-4" /> Trades couldn&apos;t be loaded right now.
      </div>
    );

  const optionName = new Map(trading.config.options.map((o) => [o.id, o.value]));
  const setupKeys = new Set(trading.config.categories.filter((c) => c.key === "setup" || c.key === "session" || c.key === "entry_type").map((c) => c.id));
  const optionCategory = new Map(trading.config.options.map((o) => [o.id, o.categoryId]));
  const wins = trades.filter((t) => t.outcome === "win").length;
  const losses = trades.filter((t) => t.outcome === "loss").length;
  const net = trades.reduce((s, t) => s + t.resultR, 0);

  function onSwitch(id: string) {
    startSwitch(async () => {
      const res = await switchWorkspace(id).catch(() => ({ error: "Couldn't reach the server." }));
      if (res.error) toast.error(`Couldn't switch: ${res.error}`);
    });
  }

  const workspaceMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex max-w-40 items-center gap-1 truncate rounded-full bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground hover:text-foreground"
          aria-label={`Trading workspace: ${trading.workspace.name}. Switch`}
        >
          {switching ? <Loader2 className="size-3 animate-spin" /> : null}
          <span className="truncate">{trading.workspace.name}</span>
          <ChevronDown className="size-3 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52 rounded-xl">
        <DropdownMenuLabel className="text-2xs uppercase tracking-wide text-muted-foreground">Show trades from</DropdownMenuLabel>
        {trading.workspaces
          .filter((w) => !w.archived)
          .map((w) => (
            <DropdownMenuItem key={w.id} onSelect={() => w.id !== trading.workspace.id && onSwitch(w.id)} className="gap-2">
              <Check className={cn("size-4", w.id === trading.workspace.id ? "text-[var(--trade-accent)]" : "invisible")} />
              {w.name}
            </DropdownMenuItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <Section
      kind="trade"
      icon={<CandlestickChart />}
      title="Trading"
      extraAction={workspaceMenu}
      count={trades.length}
      addLabel="Trade"
      onAdd={() => open("trade_form", { defaults: { date } })}
      empty={`No trades in ${trading.workspace.name}`}
    >
      <div className={cn("transition-opacity", switching && "pointer-events-none opacity-40")} aria-busy={switching || undefined}>
        <p className="flex items-center gap-2 px-2 pb-1 text-xs text-muted-foreground">
          <span className="font-semibold tabular-nums" style={{ color: net > 0 ? "var(--trade-win)" : net < 0 ? "var(--trade-loss)" : undefined }}>
            Net {fmtR(net)}
          </span>
          <span>
            {wins}W · {losses}L{trades.length - wins - losses ? ` · ${trades.length - wins - losses}BE` : ""}
          </span>
        </p>
        <ul>
          {trades.map((t) => {
            const meta = OUTCOME_META[t.outcome];
            const tags = t.optionIds.filter((id) => setupKeys.has(optionCategory.get(id) ?? "")).map((id) => optionName.get(id)).filter(Boolean).slice(0, 3);
            return (
              <li key={t.id}>
                <button type="button" onClick={() => open("trade_form", { trade: t })} className={cn(ROW, "w-full text-left")}>
                  <span className="grid h-6 min-w-8 shrink-0 place-items-center rounded-md px-1 text-2xs font-bold" style={{ color: meta.color, background: `color-mix(in oklab, ${meta.color} 15%, transparent)` }}>
                    {meta.short}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      #{t.seq}
                      {t.side && <span className="text-xs font-normal capitalize text-muted-foreground">{t.side}</span>}
                      {tags.map((x) => (
                        <Tag key={x}>{x}</Tag>
                      ))}
                    </span>
                    {t.notes && <span className="line-clamp-1 text-xs text-muted-foreground">{t.notes}</span>}
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums" style={{ color: meta.color }}>
                    {fmtR(t.resultR)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}

