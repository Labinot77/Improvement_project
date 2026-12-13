"use client";

import { ExportTrades } from "@/app/trading/components/ExportTrades";
import type { TradeCategory } from "@/types/trading";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import { LoginModal } from "@/app/components/dashboard/modal/login";
import { ProfileModal } from "@/app/components/dashboard/modal/profile";
import { LessonModal } from "@/app/lessons/components/Modal/Edit";
import { ConfirmModal } from "@/app/components/dashboard/modal/Confirm";
import { RecipeForm } from "@/app/recipes/components/Form";
import { RecipePreviewModal } from "@/app/recipes/components/modal/Preview";
import { Modal, type ModalSize, type ModalVariant } from "@/app/components/Modal";
import { JournalForm } from "@/app/journal/components/Modal/Form";
import { JournalPreviewModal } from "@/app/journal/components/Modal/Preview";
import type { DeleteScope, TodoTask } from "@/types/Progress/progress";
import { TaskModal, type RepeatPreset } from "@/app/progress/components/Create";
import { DeleteTaskModal } from "@/app/progress/components/DeleteTask";
import { NotificationCenter } from "@/app/components/notifications/NotificationCenter";
import { WorkoutModal } from "@/app/activity/components/WorkoutModal";
import { TemplateModal } from "@/app/activity/components/TemplateModal";
import { ExerciseForm } from "@/app/activity/components/ExerciseForm";
import { ExercisePicker } from "@/app/activity/components/ExercisePicker";
import { ExerciseDetail } from "@/app/activity/components/ExerciseDetail";
import type { Activity, ActivityType, Exercise, ExerciseStatus, WorkoutTemplate } from "@/types/fitness";
import { SleepModal } from "@/app/sleep/components/SleepModal";
import type { SleepEntry } from "@/types/sleep";
import type { Lesson } from "@/types/lessons";
import type { Recipe, RecipeFormValues, RecipeImageChange } from "@/types/Recipies/main";
import type { LessonFormValues } from "@/app/lessons/components/Form_modal";
import { LessonPreviewModal } from "@/app/lessons/components/Modal/Preview";
import type { JournalEntry, JournalFormValues } from "@/types/journal";
import { OccasionModal } from "@/app/calendar/components/Occasions";
import type { Occasion } from "@/types/calendar";
import { TradeForm, type TradeFormProps } from "@/app/trading/components/TradeForm";
import { CategoryDrawer, NewCategoryDrawer, OptionsDrawer } from "@/app/trading/components/OptionsDrawer";
import { DeleteWorkspaceDrawer, ImportTradesDrawer, WorkspaceFormDrawer, WorkspacesDrawer } from "@/app/trading/components/Workspaces";
import type { TradeWorkspace } from "@/types/trading";
import { MoreMenu, QuickCreate } from "@/app/components/layout/MobileSheets";
import { SettingsDrawer } from "@/app/settings/components/SettingsDrawer";
import type { SettingsSection } from "@/app/settings/components/SettingsContent";

/* -------------------------------------------------------------------------- */
/*  Modal names and the props each one takes                                  */
/* -------------------------------------------------------------------------- */

export type ModalProps = {
  login: Record<string, never>;
  profile: Record<string, never>;
  lesson: {
    lesson?: Lesson;
    selectedDate?: string;
    onSave: (id: string | undefined, values: LessonFormValues) => void | Promise<void>;
  };
  lesson_preview: {
    lesson: Lesson;
    // Optional: the Lessons list passes its own so its view updates right away
    onSave?: (id: string, values: LessonFormValues) => Promise<void>;
    onDelete?: () => void | Promise<void>;
  };
  confirm: {
    onConfirm: () => void | Promise<void>;
    title?: string;
    description?: string;
    itemName?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    loadingLabel?: string;
  };
  progress_create: { date?: string; task?: TodoTask; start?: string; nonNegotiable?: boolean; repeat?: RepeatPreset; scope?: "occurrence" | "series" };
  task_delete: { task: TodoTask; onConfirm: (scope: DeleteScope) => void };
  notifications: Record<string, never>;
  settings: { section?: SettingsSection };
  workout_form: {
    date?: string;
    /** Start from a template */
    template?: WorkoutTemplate;
    /** Edit this session */
    activity?: Activity;
    /** Start with these exercises (e.g. "Log it" in Try out) */
    exerciseIds?: string[];
    /** Start as this session type ("Log other activity") */
    type?: ActivityType;
  };
  template_form: { template?: WorkoutTemplate };
  exercise_form: { exercise?: Exercise; name?: string; status?: ExerciseStatus; onSaved?: (exercise: Exercise) => void };
  exercise_picker: { exercises: Exercise[]; exclude: string[]; onPick: (exercises: Exercise[]) => void };
  exercise_detail: { exercise: Exercise; activities: Activity[] };
  sleep_form: { date?: string; entry?: SleepEntry; defaults?: { bedtime: string; wakeTime: string } };
  // CHANGED: onSave may be async so the form can show "Saving…" and errors
  recipe_form: { recipe?: Recipe; onSave: (id: string, values: RecipeFormValues, image?: RecipeImageChange) => void | Promise<void> };
  recipe_preview: { recipe: Recipe; onSave: (id: string, values: RecipeFormValues, image?: RecipeImageChange) => void | Promise<void>; onDelete: (id:string) => void | Promise<void>};
  journal_form: {
    entry?: JournalEntry;
    defaultDate?: string;
    onSave: (values: JournalFormValues) => Promise<void>;
  };
  journal_preview: {
    entry: JournalEntry;
    onSave: (values: JournalFormValues) => Promise<void>;
    onDelete: () => Promise<void>;
  };
  occasion_form: { occasion?: Occasion; date?: string };
  trade_form: Omit<TradeFormProps, "open" | "onOpenChange">;
  trade_options: Record<string, never>;
  trade_export: { workspace: { id: string; name: string }; ids: string[]; categories: TradeCategory[] };
  trade_category: { categoryId: string };
  trade_category_new: Record<string, never>;
  workspace_form: { workspace?: TradeWorkspace };
  workspace_manage: Record<string, never>;
  workspace_delete: { workspace: TradeWorkspace };
  workspace_import: { workspace: TradeWorkspace };
  // Phone bottom bar
  quick_create: Record<string, never>;
  more_menu: Record<string, never>;
};

export type ModalName = keyof ModalProps;

type Entry = {
  [K in ModalName]: { id: number; name: K; props: ModalProps[K]; /** What had focus when it opened, to return to on close */ returnFocus?: HTMLElement | null };
}[ModalName];

/* -------------------------------------------------------------------------- */
/*  What each modal renders (content only; the shell is <Modal>)              */
/* -------------------------------------------------------------------------- */

// `base` carries `open` and `onOpenChange`; every modal component accepts them.
function renderModal(entry: Entry, base: { open: boolean; onOpenChange: (open: boolean) => void }) {
  switch (entry.name) {
    case "login":
      return <LoginModal />;
    case "profile":
      return <ProfileModal />;
    case "lesson":
      return <LessonModal {...base} {...entry.props} />;
    case "lesson_preview":
      return <LessonPreviewModal {...base} {...entry.props} />;
    case "confirm":
      return <ConfirmModal {...base} {...entry.props} />;
    case "task_delete":
      return <DeleteTaskModal {...base} {...entry.props} />;
    case "notifications":
      return <NotificationCenter {...base} />;
    case "settings":
      return <SettingsDrawer {...base} {...entry.props} />;
    case "progress_create":
      return <TaskModal {...base} {...entry.props} />;
    case "workout_form":
      return <WorkoutModal {...base} {...entry.props} />;
    case "template_form":
      return <TemplateModal {...base} {...entry.props} />;
    case "exercise_form":
      return <ExerciseForm {...base} {...entry.props} />;
    case "exercise_picker":
      return <ExercisePicker {...base} {...entry.props} />;
    case "exercise_detail":
      return <ExerciseDetail {...base} {...entry.props} />;
    case "sleep_form":
      return <SleepModal {...base} {...entry.props} />;
    case "recipe_form":
      return <RecipeForm {...base} {...entry.props} />;
    case "recipe_preview":
      return <RecipePreviewModal {...base} {...entry.props} />;
    case "journal_form":
      return <JournalForm {...base} {...entry.props} />;
    case "journal_preview":
      return <JournalPreviewModal {...base} {...entry.props} />;
    case "occasion_form":
      return <OccasionModal {...base} {...entry.props} />;
    case "trade_form":
      return <TradeForm {...base} {...entry.props} />;
    case "trade_export":
      return <ExportTrades {...base} {...entry.props} />;
    case "trade_options":
      return <OptionsDrawer />;
    case "trade_category":
      return <CategoryDrawer {...base} {...entry.props} />;
    case "trade_category_new":
      return <NewCategoryDrawer {...base} />;
    case "workspace_form":
      return <WorkspaceFormDrawer {...base} {...entry.props} />;
    case "workspace_manage":
      return <WorkspacesDrawer {...base} />;
    case "workspace_delete":
      return <DeleteWorkspaceDrawer {...base} {...entry.props} />;
    case "workspace_import":
      return <ImportTradesDrawer {...base} {...entry.props} />;
    case "quick_create":
      return <QuickCreate />;
    case "more_menu":
      return <MoreMenu {...base} />;

    default: {
      // Compile error here means a name in ModalProps has no case above
      const unhandled: never = entry;
      return unhandled;
    }
  }
}

/* -------------------------------------------------------------------------- */
/*  Desktop width per modal (anything not listed is "md")                     */
/*  sm 448px · md 512px · lg 672px · xl 896px                                 */
/* -------------------------------------------------------------------------- */

// Forms and detail views open as side sheets; these are the exceptions
const VARIANT: Partial<Record<ModalName, ModalVariant>> = {
  confirm: "alert",
  task_delete: "alert",
  login: "dialog",
};

const SIZE: Partial<Record<ModalName, ModalSize>> = {
  login: "sm",
  profile: "sm",
  confirm: "sm",
  task_delete: "sm",
  workout_form: "lg",
  template_form: "lg",
  exercise_detail: "lg",
  recipe_form: "lg",
  recipe_preview: "lg",
  lesson_preview: "lg",
  journal_preview: "lg",
  journal_form: "xl",
  trade_options: "lg",
  trade_export: "md",
  trade_category: "lg",
  quick_create: "sm",
  more_menu: "sm",
  notifications: "sm",
  settings: "lg",
};

// Launchers: when something opened from one of these saves and closes itself, the launcher
// closes too (you're done). Backing out of it (✕, Back, Esc) returns to the launcher instead.
const CLOSES_AFTER_CHILD: ModalName[] = ["quick_create"];

/* -------------------------------------------------------------------------- */
/*  Provider                                                                  */
/* -------------------------------------------------------------------------- */

interface ModalContextValue {
  open: <K extends ModalName>(name: K, props: ModalProps[K]) => void;
  close: () => void;
  closeAll: () => void;
  /**
   * Lets the topmost modal block dismissal (overlay click, swipe, Esc),
   * e.g. while a form is saving. Always reset to `false` when done,
   * including on error, or the modal can't be closed.
   */
  setDismissLocked: (locked: boolean) => void;
}

const ModalContext = createContext<ModalContextValue | null>(null);

export function useModal() {
  const context = useContext(ModalContext);
  if (!context) throw new Error("useModal must be used inside ModalProvider");
  return context;
}

let nextId = 0;

export function ModalProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Entry[]>([]);
  const dismissLocked = useRef(false);

  const api = useMemo<ModalContextValue>(
    () => ({
      open: (name, props) => {
        dismissLocked.current = false; // a fresh modal never starts locked
        const returnFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
        setStack((s) => [...s, { id: nextId++, name, props, returnFocus } as Entry]);
      },
      close: () => setStack((s) => s.slice(0, -1)),
      closeAll: () => setStack([]),
      setDismissLocked: (locked) => {
        dismissLocked.current = locked;
      },
    }),
    [],
  );

  /** Close a modal; `finished` = its own content closed it (a save), which also closes a launcher below */
  const remove = useCallback((entry: Entry, finished = false) => {
    dismissLocked.current = false;
    (entry.props as { onClose?: () => void }).onClose?.();
    let target = entry.returnFocus;
    setStack((s) => {
      const i = s.findIndex((e) => e.id === entry.id);
      const below = s[i - 1];
      const launcherDone = finished && below && CLOSES_AFTER_CHILD.includes(below.name);
      if (launcherDone) target = below.returnFocus;
      return s.filter((e) => e.id !== entry.id && !(launcherDone && e.id === below.id));
    });
    // Keyboard users carry on from the button that opened it (drawers here open by name, not from
    // a linked trigger, so the dialog itself can't know where to return). Only when focus would
    // otherwise be lost, and only to something still on the page.
    setTimeout(() => {
      const lost = !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected;
      if (lost && target?.isConnected) target.focus({ preventScroll: true });
    }, 350);
  }, []);

  return (
    <ModalContext.Provider value={api}>
      {children}

      {stack.map((entry, index) => (
        <StackedModal key={entry.id} entry={entry} isTop={index === stack.length - 1} remove={remove} dismissLocked={dismissLocked} />
      ))}
    </ModalContext.Provider>
  );
}

/** One open modal in the stack */
function StackedModal({ entry, isTop, remove, dismissLocked }: { entry: Entry; isTop: boolean; remove: (entry: Entry, finished?: boolean) => void; dismissLocked: React.RefObject<boolean> }) {
  // User dismissals (Esc, overlay, close button): only the topmost modal, and not while it's saving
  const onDismiss = (open: boolean) => {
    if (open || !isTop || dismissLocked.current) return;
    remove(entry);
  };
  // The modal's own content closing itself (e.g. after a successful save) always works, even while
  // the dismiss lock is still on (forms that closed before unlocking used to save but stay open)
  const onOpenChange = (open: boolean) => {
    if (!open) remove(entry, true);
  };
  return (
    <Modal open onOpenChange={onDismiss} size={SIZE[entry.name]} variant={VARIANT[entry.name]}>
      {renderModal(entry, { open: true, onOpenChange })}
    </Modal>
  );
}
