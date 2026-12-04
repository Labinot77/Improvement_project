"use client";

import { createContext, useContext, useEffect, useId, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { useIsMobile } from "@/lib/Mobile";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Shared overlay shell                                                      */
/*                                                                            */
/*  variant "drawer" (default) forms & details: shadcn Drawer from the right  */
/*                    on desktop, from the bottom on phones                   */
/*  variant "dialog"  focused steps (sign in): centred Dialog on desktop      */
/*  variant "alert"   confirmations: AlertDialog everywhere                   */
/*                                                                            */
/*  <Modal open onOpenChange size="md">                                       */
/*    <ModalHeader icon={<Plus />} title="New task" subtitle="…" />           */
/*    <ModalBody>…fields…</ModalBody>       (the only part that scrolls)      */
/*    <ModalFooter cancel error={error}><ModalButton>Save</ModalButton>…      */
/*  </Modal>                                                                  */
/* -------------------------------------------------------------------------- */

export type ModalSize = "sm" | "md" | "lg" | "xl";
export type ModalVariant = "drawer" | "dialog" | "alert";

// Prefixed like the base DrawerContent classes so they override them
const DRAWER_WIDTH: Record<ModalSize, string> = {
  sm: "data-[vaul-drawer-direction=right]:sm:max-w-[420px]",
  md: "data-[vaul-drawer-direction=right]:sm:max-w-[480px]",
  lg: "data-[vaul-drawer-direction=right]:sm:max-w-[600px]",
  xl: "data-[vaul-drawer-direction=right]:sm:max-w-[820px]",
};
const DIALOG_WIDTH: Record<ModalSize, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
};

const PANEL =
  "flex flex-col gap-0 overflow-hidden border-border bg-card p-0 text-foreground";

/** drawer-right (desktop), drawer-bottom (phones), dialog, alert */
export type Surface = "drawer-right" | "drawer-bottom" | "dialog" | "alert";
const ModalContext = createContext<{
  surface: Surface;
  close: () => void;
} | null>(null);

/**
 * Whether a form in this modal may focus its first field when it opens.
 * Only with a mouse / trackpad: on touch screens focusing a field opens the
 * on-screen keyboard, so fields wait until you tap them.
 */
export function useAutoFocus() {
  const ctx = useContext(ModalContext);
  const fine = useSyncExternalStore(
    (l) => {
      const mq = window.matchMedia("(pointer: fine)");
      mq.addEventListener("change", l);
      return () => mq.removeEventListener("change", l);
    },
    () => window.matchMedia("(pointer: fine)").matches,
    () => false,
  );
  return fine && ctx?.surface !== "drawer-bottom";
}

// Touch screens: when a drawer opens, focus the panel itself (screen readers start there)
// instead of the first control, so the keyboard never opens on its own
function focusPanelOnTouch(e: Event) {
  if (window.matchMedia("(pointer: fine)").matches) return;
  e.preventDefault();
  (e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
}

/** Which primitive the modal is rendered with, plus a close() helper. */
export function useModalShell() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error("Modal parts must be rendered inside <Modal>");
  return ctx;
}

/* -------------------------------------------------------------------------- */
/*  Nested drawers                                                            */
/*                                                                            */
/*  Every open drawer registers here in opening order. A drawer opened from   */
/*  another one stacks on top; the ones underneath stay mounted (their form   */
/*  values, selections and scroll position are kept) and step back visually. */
/*  Closing the top drawer (✕/Back, Esc, tapping outside) reveals the one     */
/*  below, never the whole stack.                                             */
/* -------------------------------------------------------------------------- */

let layers: string[] = [];
const layerListeners = new Set<() => void>();
const notifyLayers = () => layerListeners.forEach((l) => l());

function useDrawerLayer(active: boolean) {
  const id = useId();
  useEffect(() => {
    if (!active) return;
    layers = [...layers, id];
    notifyLayers();
    return () => {
      layers = layers.filter((x) => x !== id);
      notifyLayers();
    };
  }, [active, id]);
  const stack = useSyncExternalStore(
    (l) => {
      layerListeners.add(l);
      return () => layerListeners.delete(l);
    },
    () => layers,
    () => layers,
  );
  const index = stack.indexOf(id);
  return { index: Math.max(0, index), depth: index < 0 ? 0 : stack.length - 1 - index };
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
// A drawer with others on top of it steps back: a little smaller, shifted and dimmed.
// Uses the separate `translate` / `scale` properties so it never fights vaul's own transform.
function behindStyle(depth: number, right: boolean): CSSProperties {
  const t = `translate 380ms ${EASE}, scale 380ms ${EASE}, filter 380ms ${EASE}`;
  if (!depth) return { transition: t };
  return right
    ? { translate: `${-24 * depth}px 0`, scale: `${1 - 0.03 * depth}`, filter: "brightness(0.94)", transition: t }
    : { translate: `0 ${-10 * depth}px`, scale: `${1 - 0.05 * depth}`, transformOrigin: "50% 0", filter: "brightness(0.94)", transition: t };
}

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  size?: ModalSize;
  variant?: ModalVariant;
  hideClose?: boolean;
  className?: string;
  children: ReactNode;
}

export function Modal({
  open,
  onOpenChange,
  size = "md",
  variant = "drawer",
  hideClose = false,
  className,
  children,
}: ModalProps) {
  const isMobile = useIsMobile();
  const close = () => onOpenChange(false);
  const isDrawer = variant === "drawer" || (variant === "dialog" && isMobile);
  const layer = useDrawerLayer(open && isDrawer);
  const surface: Surface =
    variant === "alert"
      ? "alert"
      : isMobile
        ? "drawer-bottom"
        : variant === "dialog"
          ? "dialog"
          : "drawer-right";

  const body = (
    <ModalContext.Provider value={{ surface, close }}>
      {!hideClose && surface !== "alert" && (
        <CloseButton surface={surface} onClick={close} back={isDrawer && layer.index > 0} />
      )}
      {children}
    </ModalContext.Provider>
  );

  if (surface === "alert") {
    return (
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent className={cn("gap-0 p-0", className)}>
          {body}
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  if (surface === "dialog") {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton={false}
          className={cn(
            PANEL,
            "max-h-[90dvh] w-full rounded-xl border shadow-pop ring-0",
            DIALOG_WIDTH[size],
            className,
          )}
        >
          {body}
        </DialogContent>
      </Dialog>
    );
  }

  const right = surface === "drawer-right";
  return (
    <>
      {open && !right && <KeyboardInset />}
      <Drawer
        open={open}
        onOpenChange={onOpenChange}
        direction={right ? "right" : "bottom"}
        // Desktop: no drag-to-close, so selecting text in a field never moves the panel
        handleOnly={right}
        // Phones: don't lift the drawer above the keyboard; the keyboard overlays it
        // and the focused field is scrolled into view instead (useKeyboardInset)
        repositionInputs={false}
      >
        <DrawerContent
          data-layer={layer.index}
          data-behind={layer.depth > 0 || undefined}
          style={behindStyle(layer.depth, right)}
          // Nested drawers add only a light veil, so stacking doesn't keep darkening the page
          overlayClassName={layer.index > 0 ? "bg-black/5 supports-backdrop-filter:backdrop-blur-none" : undefined}
          onOpenAutoFocus={focusPanelOnTouch}
          tabIndex={-1}
          onPointerDownOutside={keepOpenForPopups}
          onInteractOutside={keepOpenForPopups}
          onFocusOutside={keepOpenForPopups}
          className={cn(
            PANEL,
            "shadow-pop",
            // Bottom (phones), like an iOS sheet: full width, rounded top, stops below the status bar.
            // Short forms size to their content; big forms (lg/xl) open full height.
            "data-[vaul-drawer-direction=bottom]:max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] data-[vaul-drawer-direction=bottom]:rounded-t-[1.25rem] data-[vaul-drawer-direction=bottom]:border-x-0 data-[vaul-drawer-direction=bottom]:border-b-0",
            (size === "lg" || size === "xl") && "data-[vaul-drawer-direction=bottom]:h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)]",
            // Right (desktop): floating panel with a small inset
            "data-[vaul-drawer-direction=right]:inset-y-2 data-[vaul-drawer-direction=right]:right-2 data-[vaul-drawer-direction=right]:w-[calc(100%-1rem)] data-[vaul-drawer-direction=right]:rounded-xl data-[vaul-drawer-direction=right]:border",
            DRAWER_WIDTH[size],
            className,
          )}
        >
          {body}
        </DrawerContent>
      </Drawer>
    </>
  );
}

/**
 * While a bottom drawer is open on a phone, keep --keyboard-inset set to the height
 * the on-screen keyboard covers, and scroll any field you focus into view above it.
 * ModalBody adds that inset as bottom padding, so the last fields can scroll clear.
 */
function KeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    const update = () => {
      const covered = vv
        ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
        : 0;
      root.style.setProperty("--keyboard-inset", `${Math.round(covered)}px`);
    };
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (
        !el?.matches("input, textarea, select, [contenteditable=true]") ||
        !el.closest("[data-vaul-drawer]")
      )
        return;
      // Wait for the keyboard to finish opening, then bring the field into the visible part
      window.setTimeout(() => {
        update();
        el.scrollIntoView({ block: "center", behavior: document.documentElement.dataset.motion === "reduce" ? "auto" : "smooth" });
      }, 300);
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    document.addEventListener("focusin", onFocus);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      document.removeEventListener("focusin", onFocus);
      root.style.removeProperty("--keyboard-inset");
    };
  }, []);
  return null;
}

/*
 * vaul ships its own copy of Radix Dialog, so it can't see that a Select, date picker,
 * menu or hover card (from our radix-ui package) is open on top of it. A tap outside that
 * popup would close the popup AND count as "outside the drawer", closing the drawer too.
 * While any popup is open (or the event comes from one), only the popup closes.
 */
const POPUP =
  "[data-radix-popper-content-wrapper], [data-slot=select-content], [data-slot=popover-content], [data-slot=dropdown-menu-content], [data-slot=hover-card-content], [data-slot=context-menu-content], [role=listbox], [role=menu]";

// Whether a popup was open when the current tap/click began. Recorded in the capture phase
// on window, before the popup closes itself, so the drawer can still tell afterwards.
let popupAtPointerDown = false;
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => (popupAtPointerDown = !!document.querySelector(POPUP)), { capture: true });
}

// Drawers can stack (e.g. the calendar's day drawer opens the task form on top).
// A tap inside another drawer or dialog is never "outside" for the one underneath.
const OTHER_LAYER = "[data-vaul-drawer], [role=dialog], [role=alertdialog]";

function keepOpenForPopups(e: { target: EventTarget | null; currentTarget?: EventTarget | null; preventDefault: () => void }) {
  const target = e.target instanceof Element ? e.target : null;
  if (popupAtPointerDown || target?.closest(POPUP) || document.querySelector(POPUP) || target?.closest(OTHER_LAYER)) e.preventDefault();
}

// Lines up with the header icon (the bottom drawer has a drag handle above it)
// Nested drawers show "Back" (closing returns to the drawer underneath)
function CloseButton({
  surface,
  onClick,
  back,
}: {
  surface: Surface;
  onClick: () => void;
  back?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={back ? "Back" : "Close"}
      title={back ? "Back" : "Close"}
      data-touch
      className={cn(
        "absolute right-4 z-20 grid size-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        surface === "drawer-bottom" ? "top-[38px]" : "right-5 top-[22px]",
      )}
    >
      {back ? <ChevronLeft className="size-4" /> : <X className="size-4" />}
    </button>
  );
}
