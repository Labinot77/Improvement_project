"use client";

import { useState } from "react";
import { Trash2, AlertTriangle, type LucideIcon } from "lucide-react";
import { ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/app/components/Modal";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;

  title?: string;
  description?: string;
  itemName?: string;
  confirmLabel?: string;
  cancelLabel?: string;

  /**
   * "destructive" = red (delete/remove-style actions)
   * "default" = indigo (replace/confirm/neutral actions)
   */
  variant?: "destructive" | "default";
  /** Shorthand for variant: `destructive: false` gives the neutral style. */
  destructive?: boolean;

  /** Icon shown in the header badge. Defaults to AlertTriangle. */
  icon?: LucideIcon;
  /** Icon shown inside the confirm button. Defaults to Trash2 for destructive. */
  confirmIcon?: LucideIcon;
  /** Label while onConfirm is pending. Defaults to `${confirmLabel}…`. */
  loadingLabel?: string;
}

/**
 * Generic confirmation modal (content only; the provider wraps it in <Modal>).
 *
 *   open("confirm", { title: "Delete item", itemName: "Recipe", onConfirm })
 *   open("confirm", { title: "Replace entry", variant: "default", confirmLabel: "Replace", onConfirm })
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
  icon,
  confirmIcon,
  loadingLabel,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const destructive = variant ? variant === "destructive" : destructiveProp ?? true;
  const color = destructive ? "var(--destructive)" : "var(--primary)";

  const HeaderIcon = icon ?? AlertTriangle;
  const ConfirmIcon = confirmIcon ?? (destructive ? Trash2 : undefined);

  async function handleConfirm() {
    setLoading(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const subtitle = itemName ?? (destructive ? "This action cannot be undone." : undefined);
  const body =
    description ??
    (itemName
      ? `Are you sure you want to delete ${itemName}? This action cannot be undone.`
      : "Are you sure? This action cannot be undone.");

  return (
    <>
      <ModalHeader icon={<HeaderIcon />} color={color} title={title} subtitle={subtitle} />

      <ModalBody>
        <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
      </ModalBody>

      <ModalFooter error={error}>
        <ModalButton variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>
          {cancelLabel}
        </ModalButton>
        <ModalButton
          onClick={handleConfirm}
          disabled={loading}
          className={
            destructive
              ? "border border-destructive/30 bg-destructive/15 text-destructive hover:bg-destructive/25 hover:opacity-100"
              : "border border-primary/30 bg-primary/15 text-sage hover:bg-primary/25 hover:opacity-100"
          }
        >
          {!loading && ConfirmIcon && <ConfirmIcon />}
          {loading ? loadingLabel ?? `${confirmLabel}…` : confirmLabel}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
