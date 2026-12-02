"use client";

import { createContext, useContext, type ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { AlertDialog, AlertDialogContent } from "@/components/ui/alert-dialog";
import { useIsMobile } from "@/lib/Mobile";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Shared overlay shell                                                      */
/*                                                                            */
/*  variant "sheet"  (default) forms & details: right-side Sheet on desktop   */
/*  variant "dialog" focused steps (sign in): centred Dialog on desktop       */
/*  variant "alert"  confirmations: AlertDialog everywhere                    */
/*  On phones, sheet and dialog become a bottom drawer.                       */
/*                                                                            */
/*  <Modal open onOpenChange size="md">                                       */
/*    <ModalHeader icon={<Plus />} title="New task" subtitle="…" />           */
/*    <ModalBody>…fields…</ModalBody>       (the only part that scrolls)      */
/*    <ModalFooter error={error}><ModalButton>Save</ModalButton></ModalFooter>*/
/*  </Modal>                                                                  */
/* -------------------------------------------------------------------------- */

export type ModalSize = "sm" | "md" | "lg" | "xl";
export type ModalVariant = "sheet" | "dialog" | "alert";

// Prefixed like the base SheetContent classes so they override them
const SHEET_WIDTH: Record<ModalSize, string> = {
  sm: "data-[side=right]:sm:max-w-[420px]",
  md: "data-[side=right]:sm:max-w-[480px]",
  lg: "data-[side=right]:sm:max-w-[600px]",
  xl: "data-[side=right]:sm:max-w-[820px]",
};
const DIALOG_WIDTH: Record<ModalSize, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
};

const PANEL = "flex flex-col gap-0 overflow-hidden border-border bg-card p-0 text-foreground";

type Surface = "sheet" | "dialog" | "drawer" | "alert";
const ModalContext = createContext<{ surface: Surface; close: () => void } | null>(null);

/** Which primitive the modal is rendered with, plus a close() helper. */
export function useModalShell() {
  const ctx = useContext(ModalContext);
  if (!ctx) throw new Error("Modal parts must be rendered inside <Modal>");
  return ctx;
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

export function Modal({ open, onOpenChange, size = "md", variant = "sheet", hideClose = false, className, children }: ModalProps) {
  const isMobile = useIsMobile();
  const close = () => onOpenChange(false);
  const surface: Surface = variant === "alert" ? "alert" : isMobile ? "drawer" : variant;

  const body = (
    <ModalContext.Provider value={{ surface, close }}>
      {!hideClose && surface !== "alert" && <CloseButton surface={surface} onClick={close} />}
      {children}
    </ModalContext.Provider>
  );

  if (surface === "alert") {
    return (
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent className={cn("gap-0 p-0", className)}>{body}</AlertDialogContent>
      </AlertDialog>
    );
  }

  if (surface === "drawer") {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className={cn(PANEL, "rounded-t-xl border-x-0 border-b-0 data-[vaul-drawer-direction=bottom]:max-h-[92dvh]", className)}>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }

  if (surface === "dialog") {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className={cn(PANEL, "max-h-[90dvh] w-full rounded-xl border shadow-pop ring-0", DIALOG_WIDTH[size], className)}>
          {body}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className={cn(PANEL, "shadow-pop data-[side=right]:w-full data-[side=right]:border-l", SHEET_WIDTH[size], className)}
      >
        {body}
      </SheetContent>
    </Sheet>
  );
}

// Lines up with the header icon (the drawer has a drag handle above it)
function CloseButton({ surface, onClick }: { surface: Surface; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close"
      className={cn(
        "absolute right-4 z-20 grid size-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        surface === "drawer" ? "top-[38px]" : "right-5 top-[22px]",
      )}
    >
      <X className="size-4" />
    </button>
  );
}
