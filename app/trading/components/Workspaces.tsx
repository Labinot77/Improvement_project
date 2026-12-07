"use client";

import { useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Check, ChevronDown, ChevronRight, Download, FileUp, Layers, Loader2, Pencil, Plus, Settings2, Trash2, TriangleAlert, Upload } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ModalBody, ModalButton, ModalField, ModalFooter, ModalHeader, modalField, modalTextarea, useAutoFocus } from "@/app/components/Modal";
import { useModal } from "@/providers/Modalprovider";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { TRADING_COLOR, WORKSPACE_KINDS } from "@/constants/trading";
import { addWorkspace, editWorkspace, exportTradesCsv, importTradesCsv, moveWorkspaces, removeWorkspace } from "@/app/trading/actions/main";
import { tradesToCsv } from "@/app/trading/data/csv";
import { useTradeConfig, useWorkspaces } from "./useTradeConfig";
import type { TradeWorkspace } from "@/types/trading";

/*
 * Trading workspaces: independent datasets ("Main Strategy", "Strategy V2"…). The switcher sits at
 * the top of the Trading page; everything below it (stats, charts, list, filters, the trade form
 * and Trade properties) belongs to the workspace it shows. Creating, editing, archiving, deleting,
 * export and import live in drawers opened through the modal system.
 */

type DrawerProps = { open: boolean; onOpenChange: (open: boolean) => void };

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const since = (w: TradeWorkspace) => format(parseISO(w.createdAt), "d MMM yyyy");
/** "Backtest · 42 trades" */
export const workspaceMeta = (w: TradeWorkspace) => [w.kind, plural(w.trades, "trade")].filter(Boolean).join(" · ");

const reach = { error: "Couldn't reach the server." };

/* --------------------------------- Switcher --------------------------------- */

export function WorkspaceSwitcher({ active, onSwitch, switchingTo }: { active: TradeWorkspace; onSwitch: (id: string) => void; switchingTo: string | null }) {
  const workspaces = useWorkspaces();
  const { open } = useModal();
  const list = (workspaces.length ? workspaces : [active]).filter((w) => !w.archived);
  const pending = switchingTo ? list.find((w) => w.id === switchingTo) : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Workspace: ${active.name}. Switch workspace`}
          className="group flex w-full min-w-0 items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-left shadow-xs transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:w-auto sm:min-w-72 sm:max-w-md"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_oklab,var(--trade-accent)_14%,transparent)] text-[var(--trade-accent)]">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Layers className="size-4" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-2xs font-medium uppercase tracking-wide text-muted-foreground">Workspace</span>
            <span className="block truncate text-sm font-semibold">{pending ? `Opening ${pending.name}…` : active.name}</span>
            {!pending && <span className="block truncate text-xs text-muted-foreground">{active.description || workspaceMeta(active)}</span>}
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[min(22rem,calc(100vw-2rem))] rounded-xl border-border bg-popover p-1 shadow-pop">
        <DropdownMenuLabel className="px-2 text-2xs font-medium uppercase tracking-wide text-muted-foreground">Switch workspace</DropdownMenuLabel>
        {list.map((w) => (
          <DropdownMenuItem key={w.id} onSelect={() => w.id !== active.id && onSwitch(w.id)} className="items-start gap-2.5 rounded-lg px-2 py-2">
            <Check className={cn("mt-0.5 size-4 shrink-0", w.id === active.id ? "text-[var(--trade-accent)]" : "invisible")} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{w.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{workspaceMeta(w)}</span>
            </span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => open("workspace_form", {})} className="gap-2.5 rounded-lg px-2 py-2">
          <Plus className="size-4" /> New workspace…
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => open("workspace_form", { workspace: active })} className="gap-2.5 rounded-lg px-2 py-2">
          <Pencil className="size-4" /> Edit {active.name}…
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void downloadCsv(active)} className="gap-2.5 rounded-lg px-2 py-2">
          <Download className="size-4" /> Export trades (CSV)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => open("workspace_import", { workspace: active })} className="gap-2.5 rounded-lg px-2 py-2">
          <Upload className="size-4" /> Import trades (CSV)…
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => open("workspace_manage", {})} className="gap-2.5 rounded-lg px-2 py-2">
          <Settings2 className="size-4" /> Manage workspaces…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Save a workspace's trades as CSV (the share sheet on phones, a download elsewhere) */
async function downloadCsv(w: TradeWorkspace) {
  const res = await exportTradesCsv(w.id).catch(() => reach);
  if (res.error || !("csv" in res) || !res.csv) return void toast.error(`Couldn't export: ${res.error ?? "no data"}`);
  const file = new File([res.csv], res.filename ?? "trades.csv", { type: "text/csv" });
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return;
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return; // closed the share sheet
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement("a"), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------ Create / edit ------------------------------ */

export function WorkspaceFormDrawer({ onOpenChange, workspace }: DrawerProps & { workspace?: TradeWorkspace }) {
  const workspaces = useWorkspaces();
  const { config } = useTradeConfig();
  const { open, closeAll, setDismissLocked } = useModal();
  const autoFocus = useAutoFocus();
  const editing = !!workspace;
  const current = workspaces.find((w) => w.id === config?.workspace.id) ?? workspaces.find((w) => !w.archived);
  const [name, setName] = useState(workspace?.name ?? "");
  const [description, setDescription] = useState(workspace?.description ?? "");
  const [kind, setKind] = useState(workspace?.kind ?? "");
  // New workspaces start with a copy of the current one's trade properties (never its trades)
  const [copyFrom, setCopyFrom] = useState<string | null>(current?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const nameError = touched && !name.trim() ? "Give the workspace a name." : null;

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    setTouched(true);
    if (!name.trim()) return;
    setBusy(true);
    setDismissLocked(true);
    setError(null);
    const payload = { name, description: description || null, kind: kind || null };
    const res = await (editing ? editWorkspace(workspace.id, payload) : addWorkspace({ ...payload, copyFrom })).catch(() => reach);
    setDismissLocked(false);
    setBusy(false);
    if (res.error) return setError(res.error);
    // A new workspace becomes the active one: close everything and show it
    if (editing) onOpenChange(false);
    else closeAll();
  }

  return (
    <>
      <ModalHeader
        icon={editing ? <Pencil /> : <Layers />}
        color={TRADING_COLOR}
        eyebrow="Trading workspace"
        title={editing ? `Edit ${workspace.name}` : "New workspace"}
        subtitle={editing ? `Created ${since(workspace)} · ${plural(workspace.trades, "trade")}` : "An independent set of trades and stats, e.g. for a new strategy or a test."}
      />
      <ModalBody>
        <form id="workspace-form" className="space-y-5" onSubmit={save} noValidate>
          <ModalField label="Name" htmlFor="ws-name" error={nameError}>
            <input id="ws-name" autoFocus={autoFocus && !editing} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Strategy V2" className={modalField} enterKeyHint="next" />
          </ModalField>
          <ModalField label="Description (optional)" htmlFor="ws-desc">
            <textarea id="ws-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} placeholder="What you're testing, the rules, the timeframe…" className={modalTextarea} />
          </ModalField>
          <ModalField label="Strategy type (optional)" htmlFor="ws-kind">
            <input id="ws-kind" value={kind} onChange={(e) => setKind(e.target.value)} maxLength={40} placeholder="e.g. Backtest" className={modalField} enterKeyHint="done" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {WORKSPACE_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind((v) => (v === k ? "" : k))}
                  aria-pressed={kind === k}
                  className={cn("h-7 rounded-full border px-2.5 text-xs transition-colors", kind === k ? "border-transparent bg-[color-mix(in_oklab,var(--trade-accent)_16%,transparent)] font-medium text-[var(--trade-accent)]" : "border-border text-muted-foreground hover:bg-muted")}
                >
                  {k}
                </button>
              ))}
            </div>
          </ModalField>

          {!editing && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Trade properties</legend>
              <div className="space-y-2">
                {workspaces
                  .filter((w) => !w.archived)
                  .map((w) => (
                    <Radio key={w.id} checked={copyFrom === w.id} onSelect={() => setCopyFrom(w.id)} title={`Copy from ${w.name}`} hint="Same categories and options, no trades" />
                  ))}
                <Radio checked={copyFrom === null} onSelect={() => setCopyFrom(null)} title="Start with the default set" hint="Session, Daily bias, Setup, Confluences…" />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">The new workspace starts empty: no trades are copied. Created {format(new Date(), "d MMM yyyy")}.</p>
            </fieldset>
          )}

          {editing && (
            <div className="space-y-2 rounded-xl border border-border p-4">
              <p className="text-sm font-semibold">Data</p>
              <div className="flex flex-wrap gap-2">
                <ModalButton variant="secondary" onClick={() => void downloadCsv(workspace)}>
                  <Download /> Export CSV
                </ModalButton>
                <ModalButton variant="secondary" onClick={() => open("workspace_import", { workspace })}>
                  <Upload /> Import CSV
                </ModalButton>
                <ModalButton variant="secondary" onClick={() => void archive(workspace, !workspace.archived).then((ok) => ok && onOpenChange(false))}>
                  {workspace.archived ? <ArchiveRestore /> : <Archive />} {workspace.archived ? "Restore" : "Archive"}
                </ModalButton>
              </div>
              <p className="text-xs text-muted-foreground">Archiving hides it from the switcher and keeps everything; you can restore it any time.</p>
            </div>
          )}
        </form>
      </ModalBody>
      <ModalFooter
        error={error}
        start={
          editing ? (
            <ModalButton variant="danger" icon aria-label="Delete workspace" title="Delete workspace" onClick={() => open("workspace_delete", { workspace })}>
              <Trash2 />
            </ModalButton>
          ) : undefined
        }
      >
        <ModalButton variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </ModalButton>
        <ModalButton type="submit" form="workspace-form" loading={busy}>
          {editing ? (busy ? "Saving…" : "Save") : busy ? "Creating…" : "Create"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}

function Radio({ checked, onSelect, title, hint }: { checked: boolean; onSelect: () => void; title: string; hint: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn("flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors", checked ? "border-[var(--trade-accent)] bg-[color-mix(in_oklab,var(--trade-accent)_8%,transparent)]" : "border-border hover:bg-muted/60")}
    >
      <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border", checked ? "border-[var(--trade-accent)]" : "border-muted-foreground/50")}>
        {checked && <span className="size-2 rounded-full bg-[var(--trade-accent)]" />}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

async function archive(w: TradeWorkspace, archived: boolean) {
  const res = await editWorkspace(w.id, { archived }).catch(() => reach);
  if (res.error) toast.error(res.error);
  return !res.error;
}

/* --------------------------------- Manage --------------------------------- */

export function WorkspacesDrawer({ onOpenChange }: DrawerProps) {
  const workspaces = useWorkspaces();
  const { config } = useTradeConfig();
  const { open } = useModal();
  const [busy, setBusy] = useState(false);
  const active = workspaces.filter((w) => !w.archived);
  const archived = workspaces.filter((w) => w.archived);

  async function move(i: number, d: -1 | 1) {
    const ids = active.map((w) => w.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    setBusy(true);
    const res = await moveWorkspaces([...ids, ...archived.map((w) => w.id)]).catch(() => reach);
    setBusy(false);
    if (res.error) toast.error(res.error);
  }

  return (
    <>
      <ModalHeader icon={<Layers />} color={TRADING_COLOR} title="Workspaces" subtitle="Each workspace has its own trades, numbers, trade properties and statistics." />
      <ModalBody>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {active.map((w, i) => (
            <li key={w.id} className="flex items-center gap-2 px-3 py-2.5">
              <button type="button" onClick={() => open("workspace_form", { workspace: w })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{w.name}</span>
                    {w.id === config?.workspace.id && <span className="shrink-0 rounded-md bg-[color-mix(in_oklab,var(--trade-accent)_14%,transparent)] px-1.5 text-2xs font-medium leading-5 text-[var(--trade-accent)]">Open</span>}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {workspaceMeta(w)} · since {since(w)}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
              <span className="flex shrink-0">
                <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${w.name} up`} className={MOVE}>
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" disabled={busy || i === active.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${w.name} down`} className={MOVE}>
                  <ArrowDown className="size-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>

        {archived.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Archived</p>
            <ul className="divide-y divide-border rounded-xl border border-dashed border-border">
              {archived.map((w) => (
                <li key={w.id} className="flex items-center gap-2 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-muted-foreground">{w.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{workspaceMeta(w)}</span>
                  </span>
                  <ModalButton variant="ghost" className="h-8 px-2.5 text-xs" onClick={() => void archive(w, false)}>
                    <ArchiveRestore /> Restore
                  </ModalButton>
                  <ModalButton variant="danger" icon className="size-8" aria-label={`Delete ${w.name}`} onClick={() => open("workspace_delete", { workspace: w })}>
                    <Trash2 />
                  </ModalButton>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <ModalButton variant="secondary" onClick={() => onOpenChange(false)}>
          Done
        </ModalButton>
        <ModalButton onClick={() => open("workspace_form", {})}>
          <Plus /> New workspace
        </ModalButton>
      </ModalFooter>
    </>
  );
}

const MOVE = "grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30";

/* --------------------------------- Delete --------------------------------- */

export function DeleteWorkspaceDrawer({ onOpenChange, workspace }: DrawerProps & { workspace: TradeWorkspace }) {
  const { closeAll, setDismissLocked } = useModal();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = typed.trim().toLowerCase() === workspace.name.trim().toLowerCase();

  async function remove(e?: React.FormEvent) {
    e?.preventDefault();
    if (!matches) return;
    setBusy(true);
    setDismissLocked(true);
    const res = await removeWorkspace(workspace.id, typed).catch(() => reach);
    setDismissLocked(false);
    setBusy(false);
    if (res.error) return setError(res.error);
    closeAll();
  }

  return (
    <>
      <ModalHeader icon={<TriangleAlert />} color="var(--destructive)" title={`Delete ${workspace.name}?`} subtitle="This can't be undone." />
      <ModalBody>
        <div className="space-y-2 rounded-xl border border-destructive/30 bg-destructive/[0.06] p-4 text-sm">
          <p>
            This permanently deletes <strong>{plural(workspace.trades, "trade")}</strong>, this workspace&apos;s trade properties and options, and every statistic calculated from them.
          </p>
          <p className="text-muted-foreground">Other workspaces aren&apos;t affected. To keep the data but hide the workspace, archive it instead.</p>
        </div>
        {workspace.trades > 0 && (
          <ModalButton variant="secondary" onClick={() => void downloadCsv(workspace)}>
            <Download /> Export its trades first
          </ModalButton>
        )}
        <form id="delete-workspace" onSubmit={remove}>
          <ModalField label={<>Type <strong className="text-foreground">{workspace.name}</strong> to confirm</>} htmlFor="ws-confirm">
            <input id="ws-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} className={modalField} enterKeyHint="done" />
          </ModalField>
        </form>
      </ModalBody>
      <ModalFooter error={error}>
        <ModalButton variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </ModalButton>
        <ModalButton type="submit" form="delete-workspace" disabled={!matches} loading={busy} accent="var(--destructive)" style={{ color: "white" }}>
          {busy ? "Deleting…" : "Delete forever"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}

/* --------------------------------- Import --------------------------------- */

type Check = { file: string; csv: string; added?: number; newOptions?: string[]; problems?: string[] };

export function ImportTradesDrawer({ onOpenChange, workspace }: DrawerProps & { workspace: TradeWorkspace }) {
  const { config } = useTradeConfig();
  const { setDismissLocked } = useModal();
  const input = useRef<HTMLInputElement>(null);
  const [check, setCheck] = useState<Check | null>(null);
  const [busy, setBusy] = useState<"check" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sameConfig = config?.workspace.id === workspace.id ? config : null;

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setCheck(null);
    if (file.size > 3_000_000) return setError("That file is too large (3 MB at most).");
    const csv = await file.text();
    setBusy("check");
    const res = await importTradesCsv(workspace.id, csv, true).catch(() => reach);
    setBusy(null);
    if (res.error) return setError(res.error);
    setCheck({ file: file.name, csv, ...res });
  }

  async function run() {
    if (!check?.added) return;
    setBusy("import");
    setDismissLocked(true);
    const res = await importTradesCsv(workspace.id, check.csv).catch(() => reach);
    setDismissLocked(false);
    setBusy(null);
    if ("problems" in res && res.problems?.length) return setCheck({ ...check, problems: res.problems, added: undefined });
    if (res.error) return setError(res.error);
    onOpenChange(false);
  }

  function template() {
    if (!sameConfig) return;
    const file = new File([tradesToCsv([], sameConfig)], "trades-template.csv", { type: "text/csv" });
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement("a"), { href: url, download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <ModalHeader icon={<FileUp />} color={TRADING_COLOR} eyebrow={workspace.name} title="Import trades" subtitle="Adds trades from a CSV file. Existing trades are never changed." />
      <ModalBody>
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>
            Required columns: <code className="font-mono text-xs text-foreground">date</code> (YYYY-MM-DD), <code className="font-mono text-xs text-foreground">outcome</code> (win, loss or be) and <code className="font-mono text-xs text-foreground">result_r</code>. Optional:{" "}
            <code className="font-mono text-xs text-foreground">side, expected_r, stop_loss, followed_plan, chart_1m, chart_15m, chart_4h, notes</code>, plus one column per trade property, named like it (several choices separated by &quot;;&quot;).
          </p>
          <p>The whole file is checked first. If anything is wrong, nothing is imported. Imported trades get the next numbers in {workspace.name}.</p>
          {sameConfig && (
            <button type="button" onClick={template} className="font-medium text-[var(--trade-accent)] underline-offset-2 hover:underline">
              Download a template with this workspace&apos;s columns
            </button>
          )}
        </div>

        <input ref={input} type="file" accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => void pick(e.target.files?.[0]).finally(() => (e.target.value = ""))} />
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy !== null}
          className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-border px-4 py-6 text-center transition-colors hover:bg-muted/50 disabled:opacity-60"
        >
          {busy === "check" ? <Loader2 className="size-5 animate-spin text-muted-foreground" /> : <Upload className="size-5 text-muted-foreground" />}
          <span className="text-sm font-medium">{busy === "check" ? "Checking the file…" : check ? check.file : "Choose a CSV file"}</span>
          {check && !busy && <span className="text-xs text-muted-foreground">Tap to choose another</span>}
        </button>

        {check?.problems?.length ? (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/[0.06] p-4">
            <p className="text-sm font-medium text-destructive">Nothing was imported. Fix these and try again:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {check.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        ) : check?.added != null ? (
          <div className="rounded-xl border border-border p-4 text-sm">
            <p className="font-medium">Ready to add {plural(check.added, "trade")} to {workspace.name}.</p>
            {!!check.newOptions?.length && (
              <p className="mt-1 text-muted-foreground">
                {plural(check.newOptions.length, "new option")} will be added: {check.newOptions.slice(0, 8).join(", ")}
                {check.newOptions.length > 8 ? "…" : ""}
              </p>
            )}
          </div>
        ) : null}
      </ModalBody>
      <ModalFooter error={error}>
        <ModalButton variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </ModalButton>
        <ModalButton onClick={run} disabled={!check?.added || !!check.problems?.length} loading={busy === "import"}>
          {busy === "import" ? "Importing…" : check?.added ? `Import ${plural(check.added, "trade")}` : "Import"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
