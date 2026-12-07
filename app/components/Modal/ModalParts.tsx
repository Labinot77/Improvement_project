"use client";

import { tint } from "@/lib/color";

import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { AlertDialogDescription, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { SPRING_SOFT } from "@/lib/motion";
import { useModalShell } from "./Modal";

/* -------------------------------------------------------------------------- */
/*  Header: accent glow, icon badge, title + subtitle                         */
/* -------------------------------------------------------------------------- */

interface HeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  /** Accent used for the icon badge and the soft glow. */
  color?: string;
  /** Extra content on the right of the title (e.g. a chip). */
  aside?: ReactNode;
  /** Small label above the title. */
  eyebrow?: ReactNode;
}

export function ModalHeader({ title, subtitle, icon, color = "var(--primary)", aside, eyebrow }: HeaderProps) {
  const { surface } = useModalShell();
  // Drawers (vaul), alerts and dialogs each have their own accessible Title
  const drawer = surface === "drawer-right" || surface === "drawer-bottom";
  const Title = drawer ? DrawerTitle : surface === "alert" ? AlertDialogTitle : DialogTitle;
  const Description = drawer ? DrawerDescription : surface === "alert" ? AlertDialogDescription : DialogDescription;

  return (
    <div
      className={cn(
        "relative shrink-0 border-b border-border pr-16 text-left",
        surface === "drawer-bottom" ? "px-5 py-4" : "px-6 py-5",
        // Keyboard open with little room left: a slimmer header leaves more for the form
        "[html[data-keyboard-short]_&]:py-2",
      )}
    >
      <div className="relative flex min-h-10 items-center gap-3">
        {icon && (
          <div
            className="grid size-9 shrink-0 place-items-center rounded-lg [&_svg]:size-4"
            style={{ background: tint(color, 16), color: color === "var(--primary)" ? "var(--brand-text)" : color }}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="mb-0.5 text-2xs font-medium [html[data-keyboard-short]_&]:hidden" style={{ color }}>
              {eyebrow}
            </p>
          )}
          <Title className="truncate text-lg font-semibold leading-tight text-foreground">{title}</Title>
          {subtitle && (
            <Description className="mt-1 text-xs leading-snug text-muted-foreground [html[data-keyboard-short]_&]:sr-only">{subtitle}</Description>
          )}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Body: the only part that scrolls                                          */
/* -------------------------------------------------------------------------- */

export function ModalBody({ className, children }: { className?: string; children: ReactNode }) {
  const { surface } = useModalShell();
  return (
    <motion.div
      // Content settles in just after the panel slides open
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING_SOFT, delay: 0.05 }}
      className={cn(
        "min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain",
        surface === "drawer-bottom" ? "px-5 pt-5 pb-5" : "p-6",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Footer: secondary actions / error on the left, main actions on the right  */
/* -------------------------------------------------------------------------- */

interface FooterProps {
  /** Shown in red on the left. */
  error?: ReactNode;
  /** Adds a "Cancel" button (or your label) that closes the sheet. */
  cancel?: boolean | string;
  /** Left-aligned content, e.g. a delete button or a word count. */
  start?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function ModalFooter({ error, start, cancel, className, children }: FooterProps) {
  const { surface, close } = useModalShell();
  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-3 border-t border-border bg-foreground/[0.015]",
        // The home-indicator padding isn't needed while the keyboard covers that edge
        surface === "drawer-bottom" ? "px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] [html[data-keyboard]_&]:pb-3" : "px-6 py-4",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {start}
        {error && (
          <p role="alert" className="min-w-0 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      {(children || cancel) && (
        <div className="flex shrink-0 items-center gap-2">
          {cancel && (
            <ModalButton variant="ghost" onClick={close}>
              {typeof cancel === "string" ? cancel : "Cancel"}
            </ModalButton>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Buttons                                                                   */
/* -------------------------------------------------------------------------- */

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANT: Record<Variant, string> = {
  primary: "bg-gradient-brand font-medium text-primary-foreground shadow-glow hover:bg-gradient-brand-hover",
  secondary: "border border-border text-foreground/80 hover:bg-foreground/[0.05] hover:text-foreground",
  ghost: "text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground",
  danger: "text-destructive/80 hover:bg-destructive/10 hover:text-destructive",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Accent background for primary buttons (text turns dark for contrast). */
  accent?: string;
  /** Square icon-only button. Remember an aria-label. */
  icon?: boolean;
  /** Shows a spinner and disables the button while an action runs. */
  loading?: boolean;
}

export function ModalButton({ variant = "primary", accent, icon = false, loading = false, className, style, type = "button", disabled, children, ...props }: ButtonProps) {
  // Section accents are all the brand colour now; only a different colour overrides the gradient
  const accentStyle: CSSProperties | undefined =
    variant === "primary" && accent && accent !== "var(--primary)" ? { background: accent, color: "var(--primary-foreground)", ...style } : style;

  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-lg text-sm font-medium active:scale-[0.98] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
        icon ? "w-9 px-0" : "px-4",
        VARIANT[variant],
        className,
      )}
      style={accentStyle}
      disabled={disabled || loading}
      data-touch={icon || undefined}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Shared field styles, so every form looks the same                         */
/* -------------------------------------------------------------------------- */

export const modalField =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:border-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 md:text-sm";

export const modalTextarea = cn(modalField, "h-auto resize-none py-3 leading-relaxed");

export const modalLabel = "mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground";

/** Select trigger to match modalField (shadcn <SelectTrigger>). */
export const modalSelect =
  "h-10 w-full rounded-lg border-input bg-background px-3 text-sm text-foreground data-[size=default]:h-10";

export const modalSelectContent = "border-border bg-card text-foreground";

/** Red border for a field that failed validation. */
export const fieldInvalid = "border-destructive/70 focus-visible:border-destructive focus-visible:ring-destructive/20";

/** Label + control wrapper, with an optional hint or inline validation message. */
export function ModalField({
  label,
  htmlFor,
  hint,
  error,
  className,
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  /** Inline validation message shown under the control. */
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor} className="mb-2">
        {label}
      </Label>
      {children}
      <FieldMessage error={error} hint={hint} />
    </div>
  );
}

/** Hint text, swapped for a red message when the field is invalid. */
export function FieldMessage({ error, hint }: { error?: ReactNode; hint?: ReactNode }) {
  if (!error && !hint) return null;
  return error ? (
    <motion.p
      role="alert"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-1.5 text-xs text-destructive"
    >
      {error}
    </motion.p>
  ) : (
    <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
  );
}
