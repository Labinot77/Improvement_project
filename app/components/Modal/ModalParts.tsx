"use client";

import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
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
  /** Small uppercase label above the title. */
  eyebrow?: ReactNode;
}

export function ModalHeader({ title, subtitle, icon, color = "#a1a1aa", aside, eyebrow }: HeaderProps) {
  const { surface } = useModalShell();
  const Title = surface === "drawer" ? DrawerTitle : DialogTitle;
  const Description = surface === "drawer" ? DrawerDescription : DialogDescription;

  return (
    <div
      className={cn(
        "relative shrink-0 border-b border-white/[0.07] pr-16 text-left",
        surface === "drawer" ? "px-5 py-4" : "px-6 py-5",
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 size-44 rounded-full opacity-20 blur-3xl"
        style={{ background: color }}
      />
      <div className="relative flex min-h-10 items-center gap-3">
        {icon && (
          <div
            className="grid size-10 shrink-0 place-items-center rounded-xl [&_svg]:size-[18px]"
            style={{ background: `${color}1f`, color }}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="mb-0.5 text-[10px] font-medium uppercase tracking-[0.18em]" style={{ color }}>
              {eyebrow}
            </p>
          )}
          <Title className="truncate text-lg font-semibold leading-tight text-zinc-100">{title}</Title>
          {subtitle && (
            <Description className="mt-1 text-xs leading-snug text-zinc-500">{subtitle}</Description>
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
    <div
      className={cn(
        "min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain",
        surface === "drawer" ? "px-5 py-5" : "p-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Footer: secondary actions / error on the left, main actions on the right  */
/* -------------------------------------------------------------------------- */

interface FooterProps {
  /** Shown in red on the left. */
  error?: ReactNode;
  /** Left-aligned content, e.g. a delete button or a word count. */
  start?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function ModalFooter({ error, start, className, children }: FooterProps) {
  const { surface } = useModalShell();
  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-3 border-t border-white/[0.07] bg-black/10",
        surface === "drawer" ? "px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]" : "px-6 py-4",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {start}
        {error && (
          <p role="alert" className="min-w-0 text-sm text-red-400">
            {error}
          </p>
        )}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Buttons                                                                   */
/* -------------------------------------------------------------------------- */

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANT: Record<Variant, string> = {
  primary: "bg-foreground font-semibold text-background hover:opacity-90",
  secondary: "border border-white/10 text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-100",
  ghost: "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100",
  danger: "text-red-300/80 hover:bg-red-500/10 hover:text-red-300",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Accent background for primary buttons (text turns dark for contrast). */
  accent?: string;
  /** Square icon-only button. Remember an aria-label. */
  icon?: boolean;
}

export function ModalButton({ variant = "primary", accent, icon = false, className, style, type = "button", ...props }: ButtonProps) {
  const accentStyle: CSSProperties | undefined =
    variant === "primary" && accent ? { background: accent, color: "#0d0e12", ...style } : style;

  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-full text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
        icon ? "w-10 px-0" : "px-5",
        VARIANT[variant],
        className,
      )}
      style={accentStyle}
      {...props}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*  Shared field styles, so every form looks the same                         */
/* -------------------------------------------------------------------------- */

export const modalField =
  "h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition-colors focus-visible:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/10 [color-scheme:dark] md:text-sm";

export const modalTextarea = cn(modalField, "h-auto resize-none py-3 leading-relaxed");

export const modalLabel = "mb-2 flex items-center gap-1.5 text-xs font-medium text-zinc-500";

/** Select trigger to match modalField (shadcn <SelectTrigger>). */
export const modalSelect =
  "h-11 w-full rounded-xl border-white/10 bg-white/[0.04] px-3.5 text-sm text-zinc-100 data-[size=default]:h-11";

export const modalSelectContent = "border-white/10 bg-[#1d1e24] text-zinc-100";

/** Label + control wrapper. */
export function ModalField({ label, htmlFor, className, children }: { label: ReactNode; htmlFor?: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className={modalLabel}>
        {label}
      </label>
      {children}
    </div>
  );
}
