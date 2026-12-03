"use client";

import type { ReactNode } from "react";
import { BookOpen, CalendarDays, CalendarPlus, Dumbbell, ListChecks, NotebookPen, PanelRightOpen } from "lucide-react";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from "@/components/ui/context-menu";
import { longDate } from "@/app/calendar/data/main";
import { useCreate } from "./useCreate";

/** Right-click a day (desktop): open it, jump to it, or create something on that date. */
export function DayMenu({ date, onOpenDay, onGoToDay, children }: { date: string; onOpenDay: () => void; onGoToDay: () => void; children: ReactNode }) {
  const create = useCreate();
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuLabel>{longDate(date)}</ContextMenuLabel>
        <ContextMenuItem onSelect={onOpenDay}>
          <PanelRightOpen /> Open day
        </ContextMenuItem>
        <ContextMenuItem onSelect={onGoToDay}>
          <CalendarDays /> Go to day view
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => create.task(date)}>
          <ListChecks /> New task
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => create.event(date)}>
          <CalendarPlus /> New event
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => create.workout(date)}>
          <Dumbbell /> New workout
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => create.journal(date)}>
          <NotebookPen /> New journal entry
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => create.lesson(date)}>
          <BookOpen /> New lesson
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
