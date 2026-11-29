"use client";

import { createContext, useContext, type ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { useIsMobile } from "@/lib/Mobile";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Shared modal shell                                                        */
/*                                                                            */
/*  Dialog on desktop (>= lg), bottom Drawer on mobile. The panel is a flex   */
/*  column: <ModalHeader> and <ModalFooter> stay put while <ModalBody>        */
/*  scrolls, so long forms never overflow the screen.                         */
/*                                                                            */
/*  <Modal open onOpenChange size="md">                                       */
/*    <ModalHeader icon={<Plus />} color="#55c487" title="New task" />        */
/*    <ModalBody>…fields…</ModalBody>                                         */
/*    <ModalFooter error={error}><ModalButton>Save</ModalButton></ModalFooter>*/
/*  </Modal>                                                                  */
/* -------------------------------------------------------------------------- */

export type ModalSize = "sm" | "md" | "lg" | "xl";

/** Desktop max-widths. Mobile is always a full-width drawer. */
const WIDTH: Record<ModalSize, string> = {
  sm: "sm:max-w-md", //  448px: confirmations, account
  md: "sm:max-w-lg", //  512px: short forms
  lg: "sm:max-w-2xl", // 672px: long forms, previews
  xl: "sm:max-w-4xl", // 896px: two-column layouts
};

const PANEL =
  "flex flex-col gap-0 overflow-hidden border border-white/[0.11] bg-[#191a1f] p-0 text-zinc-100 shadow-[0_32px_100px_rgba(0,0,0,.7)] ring-0";

type Surface = "dialog" | "drawer";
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
  /** Desktop width. Defaults to "md". */
  size?: ModalSize;
  /** Hide the round close button in the top-right corner. */
  hideClose?: boolean;
  className?: string;
  children: ReactNode;
}

export function Modal({ open, onOpenChange, size = "md", hideClose = false, className, children }: ModalProps) {
  const isMobile = useIsMobile();
  const close = () => onOpenChange(false);
  const surface: Surface = isMobile ? "drawer" : "dialog";

  const body = (
    <ModalContext.Provider value={{ surface, close }}>
      {!hideClose && <CloseButton surface={surface} onClick={close} />}
      {children}
    </ModalContext.Provider>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent
          className={cn(
            PANEL,
            "rounded-t-[24px] border-x-0 border-b-0 data-[vaul-drawer-direction=bottom]:max-h-[92dvh]",
            className,
          )}
        >
          {body}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(PANEL, "max-h-[90dvh] w-full rounded-[24px]", WIDTH[size], className)}
      >
        {body}
      </DialogContent>
    </Dialog>
  );
}

// Vertically centred on the header's icon (the drawer has a drag handle above it)
function CloseButton({ surface, onClick }: { surface: Surface; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close"
      className={cn(
        "absolute right-4 z-20 grid size-8 place-items-center rounded-full bg-white/[0.06] text-white/50 transition hover:rotate-90 hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20",
        surface === "drawer" ? "top-10" : "right-5 top-6",
      )}
    >
      <X className="size-4" />
    </button>
  );
}
