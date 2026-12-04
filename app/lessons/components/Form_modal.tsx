"use client";

import { tint } from "@/lib/color";

import { useState } from "react";
import { Save } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import type { Lesson, LessonCategory, LessonImpact } from "@/types/lessons";
import { ALL_CATEGORIES, ALL_IMPACTS, CATEGORY_META, IMPACT_META } from "@/app/lessons/constants/Main";
import { formatDate } from "@/lib/mics/date";
import { getUser } from "@/lib/user/getUser_client";
import No_access from "@/app/components/NoAccess";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ModalBody,
  ModalButton,
  ModalField,
  ModalFooter,
  modalField,
  modalSelect,
  modalSelectContent,
  modalTextarea, fieldInvalid, useAutoFocus } from "@/app/components/Modal";
import { cn } from "@/lib/utils";
import { useModal } from "@/providers/Modalprovider";

export const LESSON_COLOR = "var(--primary)";

export type LessonFormValues = {
  title: string;
  body: string;
  category: LessonCategory;
  impact: LessonImpact;
  date: string;
};

interface Props {
  initial?: Lesson;
  selectedDate?: string; // controlled from parent (calendar)
  onSave: (values: LessonFormValues) => void | Promise<void>;
}

// Body + footer of the lesson modal (the header lives in Modal/Edit.tsx)
export function LessonFormModal({ initial, selectedDate, onSave }: Props) {
  // Focus the first field only with a mouse / trackpad (touch: no surprise keyboard)
  const autoFocus = useAutoFocus();
  const { setDismissLocked } = useModal();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [category, setCategory] = useState<LessonCategory>(initial?.category ?? "Life");
  const [impact, setImpact] = useState<LessonImpact>(initial?.impact ?? "medium");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const { isLoggedIn } = getUser();
  const titleError = title.trim() ? null : "Name the lesson in a few words.";

  // Use selectedDate from calendar, fall back to initial date or today
  const date = initial?.date ?? selectedDate ?? formatDate(new Date());

  async function handleSave() {
    setTouched(true);
    if (titleError || saving) return;
    setSaving(true);
    setError(null);
    setDismissLocked(true);
    try {
      await onSave({ title: title.trim(), body: body.trim(), category, impact, date });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the lesson.");
    } finally {
      setSaving(false);
      setDismissLocked(false);
    }
  }

  const locked = !isLoggedIn ? "pointer-events-none select-none blur-sm" : "";

  return (
    <>
      <ModalBody className="relative">
        <div className={`space-y-5 ${locked}`}>
          <ModalField label="Lesson" htmlFor="lesson-title" error={touched ? titleError : null}>
            <Input
              id="lesson-title"
              autoFocus={autoFocus}
              placeholder="What did you learn?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSave()}
              aria-invalid={touched && !!titleError}
              className={cn(modalField, touched && titleError && fieldInvalid)}
            />
          </ModalField>

          <ModalField label={<>Details <span className="text-muted-foreground/75">(optional)</span></>} htmlFor="lesson-body">
            <Textarea
              id="lesson-body"
              placeholder="Describe the lesson, context, what happened and what you'll do differently…"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              className={modalTextarea}
            />
          </ModalField>

          <div className="grid gap-4 sm:grid-cols-2">
            <ModalField label="Category" htmlFor="lesson-category">
              <Select value={category} onValueChange={(v) => setCategory(v as LessonCategory)}>
                <SelectTrigger id="lesson-category" className={modalSelect}>
                  <SelectValue>
                    <span className="flex items-center gap-2">
                      <span>{CATEGORY_META[category].icon}</span>
                      <span>{category}</span>
                    </span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className={modalSelectContent}>
                  {ALL_CATEGORIES.filter((c) => c !== "All").map((cat) => (
                    <SelectItem key={cat} value={cat} className="focus:bg-foreground/[0.06] focus:text-foreground">
                      <span className="flex items-center gap-2">
                        <span>{CATEGORY_META[cat].icon}</span>
                        <span style={{ color: CATEGORY_META[cat].color }}>{cat}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </ModalField>

            <ModalField label="Impact">
              <div className="grid h-11 grid-cols-3 gap-1.5">
                {ALL_IMPACTS.map((imp) => {
                  const active = impact === imp;
                  const { color, label } = IMPACT_META[imp];
                  return (
                    <button
                      key={imp}
                      type="button"
                      onClick={() => setImpact(imp)}
                      className="rounded-xl border text-xs font-medium transition"
                      style={{
                        borderColor: active ? color : "color-mix(in oklab, var(--foreground) 13%, transparent)",
                        background: active ? tint(color, 16) : "transparent",
                        color: active ? color : "var(--muted-foreground)",
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </ModalField>
          </div>
        </div>

        {!isLoggedIn && <No_access />}
      </ModalBody>

      <ModalFooter cancel
        error={error}
        start={
          !error && (
            <p className="text-xs text-muted-foreground">
              Logging for{" "}
              <span className="text-foreground/80">
                {new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              </span>
            </p>
          )
        }
      >
        <ModalButton accent={LESSON_COLOR} onClick={handleSave} loading={saving} disabled={!isLoggedIn}>
          {!saving && <Save />}
          {saving ? "Saving…" : initial ? "Update lesson" : "Save lesson"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}
