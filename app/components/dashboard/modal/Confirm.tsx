"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
import { Trash2, type LucideIcon } from "lucide-react";
import { AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;

  title?: string;
  description?: string;
  itemName?: string;
  confirmLabel?: string;
  cancelLabel?: string;

  /** "destructive" (red, the default) or "default" (brand colour) */
  variant?: "destructive" | "default";
  /** Shorthand for variant: `destructive: false` gives the neutral style. */
  destructive?: boolean;

  /** Kept for compatibility; the alert dialog doesn't show a header icon. */
  icon?: LucideIcon;
  /** Icon inside the confirm button. Defaults to Trash2 for destructive. */
  confirmIcon?: LucideIcon;
  /** Label while onConfirm is pending. Defaults to `${confirmLabel}…`. */
  loadingLabel?: string;
  /** Toast shown after it succeeds. Defaults to "<itemName> deleted" for deletes. */
  successMessage?: string;
}

/**
 * Confirmation for destructive or important actions (content only; the provider
 * wraps it in an AlertDialog).
 *
 *   open("confirm", { title: "Delete recipe", itemName: "Lentil stew", onConfirm })
 */
export function ConfirmModal({
  onOpenChange,
  onConfirm,
  title = "Are you sure?",
  description,
  itemName,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant,
  destructive: destructiveProp,
  confirmIcon,
  loadingLabel,
  successMessage,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const destructive = variant ? variant === "destructive" : destructiveProp ?? true;
  const ConfirmIcon = confirmIcon ?? (destructive ? Trash2 : undefined);

  async function handleConfirm() {
    setLoading(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
      const done = successMessage ?? (destructive && itemName ? `“${itemName}” deleted` : null);
      if (done) toast.success(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const body =
    description ??
    (itemName
      ? `“${itemName}” will be permanently deleted. This can't be undone.`
      : destructive
        ? "This can't be undone."
        : "Do you want to continue?");

  return (
    <div className="grid gap-5 p-6">
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{body}</AlertDialogDescription>
      </AlertDialogHeader>

      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <AlertDialogFooter>
        <Button variant="outline" size="lg" className="px-4" onClick={() => onOpenChange(false)} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          size="lg"
          className={destructive ? "bg-destructive px-4 text-white hover:bg-destructive/90 dark:text-background" : "bg-gradient-brand shadow-glow px-4 text-primary-foreground hover:bg-gradient-brand-hover"}
          onClick={handleConfirm}
          disabled={loading}
          autoFocus
        >
          {!loading && ConfirmIcon && <ConfirmIcon />}
          {loading ? loadingLabel ?? `${confirmLabel}…` : confirmLabel}
        </Button>
      </AlertDialogFooter>
    </div>
  );
}
