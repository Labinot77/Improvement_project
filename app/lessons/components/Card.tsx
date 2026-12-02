"use client";

import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { Lesson } from "@/types/lessons";
import { useModal } from "@/providers/Modalprovider";
import { Button } from "@/components/ui/button";
import { LessonFormValues } from "./Form_modal";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface Props {
  lesson: Lesson;
  onUpdate: (id: string, values: LessonFormValues) => void | Promise<void>;
  onDelete: () => void;
}

const iconButton =
  "grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60";

export function LessonCard({ lesson, onUpdate, onDelete }: Props) {
  const { open } = useModal();

  return (
    <article
      className="flex h-full flex-col rounded-xl border border-border bg-card p-6"
      onClick={() => open("lesson_preview", { lesson })}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="rounded-lg bg-primary/10 px-3.5 py-1.5 text-sm text-brand">
          {lesson.category}
        </span>

          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                aria-label={`Actions for "${lesson.category}"`}
                className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground/75 transition-colors hover:bg-foreground/[0.06] hover:text-foreground data-[state=open]:bg-foreground/[0.06] data-[state=open]:text-foreground"
              >
                <MoreHorizontal className="size-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40 rounded-xl">
              <DropdownMenuItem
                onSelect={() => open("confirm", {
                  title: "Delete lesson",
                  description: `Are you sure you want to delete "${lesson.title}"? This action cannot be undone.`,
                  itemName: `"${lesson.title}"`,
                  onConfirm: onDelete,
                })}
                className="gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive"
              >
                <Trash2 className="size-4" />
                Delete
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => open("lesson", {
                  lesson,
                  onSave: (id: string | undefined, values: LessonFormValues) =>
                    onUpdate(id ?? lesson.id, values),
                })}
                className="gap-2 "
              >
                <Pencil className="size-4" />
                Edit 
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu> 

        {/* <div className="-mr-2 -mt-1 flex items-center">
          <Button
            type="button"
            aria-label={`Edit "${lesson.title}"`}
            className={iconButton}
            variant={"ghost"}
            onClick={() =>
              open("lesson", {
                lesson,
                onSave: (id: string | undefined, values: LessonFormValues) =>
                  onUpdate(id ?? lesson.id, values),
              })
            }
          >
            <Pencil className="size-[18px]" />
          </Button>
          <Button
            type="button"
            variant={"outline"}
            aria-label={`Delete "${lesson.title}"`}
            className={`${iconButton} hover:text-destructive`}
            onClick={() =>
              open("confirm", {
                title: "Delete lesson",
                description: `Are you sure you want to delete "${lesson.title}"? This action cannot be undone.`,
                itemName: `"${lesson.title}"`,
                onConfirm: onDelete,
              })
            }
          >
            <Trash2 className="size-[18px]" />
          </Button>
        </div> */}
      </div>

      <h3 className="mt-5 text-xl font-medium leading-snug">{lesson.title}</h3>

      <p className="mt-3 line-clamp-3 whitespace-pre-wrap leading-relaxed text-muted-foreground">
        {lesson.body || "No description added."}
      </p>

      <p className="mt-auto pt-6 text-sm text-muted-foreground">
        {new Date(`${lesson.date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
      </p>
    </article>
  );
}
