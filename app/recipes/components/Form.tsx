"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ImagePlus, Plus, Trash2, UtensilsCrossed, X } from "lucide-react";
import { MEAL_META } from "@/constants/recipes";
import { FieldMessage, ModalBody, ModalButton, ModalFooter, ModalHeader, fieldInvalid, modalField, modalLabel, modalSelect, modalSelectContent, modalTextarea, useAutoFocus } from "@/app/components/Modal";
import { cn } from "@/lib/utils";
import { useModal } from "@/providers/Modalprovider";
import { DIFFICULTIES, MEAL_TYPES, dayKey } from "@/app/recipes/data/main";
import type { Difficulty, Ingredient, MealType, Recipe, RecipeFormValues, RecipeImageChange } from "@/types/Recipies/main";
import { DatePicker } from "@/components/ui/date-picker";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const MAX_SIDE = 1600; // px, longest edge after resize
const ACCEPT = "image/jpeg,image/png,image/webp";

// Downscale to MAX_SIDE and re-encode as WebP so uploads stay small
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
}

// Content only: the provider wraps it in <Modal>.
interface RecipeFormProps {
  recipe?: Recipe; // present = edit, absent = create
  onSave: (id: string, values: RecipeFormValues, image?: RecipeImageChange) => void | Promise<void>;
  onOpenChange: (open: boolean) => void;
}

const RECIPE_COLOR = "var(--primary)";
const field = modalField;
const label = modalLabel;

export function RecipeForm({ recipe, onSave, onOpenChange }: RecipeFormProps) {
  // Focus the first field only with a mouse / trackpad (touch: no surprise keyboard)
  const autoFocus = useAutoFocus();
  const { setDismissLocked } = useModal();
  const editing = Boolean(recipe);

  const [title, setTitle] = useState(recipe?.title ?? "");
  const [mealType, setMealType] = useState<MealType>(recipe?.mealType ?? "Dinner");
  const [difficulty, setDifficulty] = useState<Difficulty>(recipe?.difficulty ?? "easy");
  const [cookMinutes, setCookMinutes] = useState(String(recipe?.cookMinutes ?? 30));
  const [overnight, setOvernight] = useState(recipe?.needsOvernightRest ?? false);
  const [servings, setServings] = useState(recipe?.servings?.toString() ?? "");
  const [date, setDate] = useState(recipe?.date ?? dayKey());
  const [cost, setCost] = useState(recipe?.estimatedCost?.toString() ?? "");
  const [ingredients, setIngredients] = useState<Ingredient[]>(recipe?.ingredients ?? []);
  const [notes, setNotes] = useState(recipe?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null); // new file to upload
  const [removed, setRemoved] = useState(false); // existing photo cleared
  const [preview, setPreview] = useState<string | null>(recipe?.imageUrl?.[0] ?? null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Free the object URL when it changes or the form closes
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  // Validate, shrink and preview a chosen file
  async function pick(file?: File | null) {
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) return setError("Use a JPG, PNG or WebP image.");
    if (file.size > 20 * 1024 * 1024) return setError("That image is too large (max 20 MB before resizing).");
    setError(null);
    try {
      const small = await shrink(file);
      setPhoto(small);
      setRemoved(false);
      setPreview(URL.createObjectURL(small));
    } catch {
      setError("Couldn't read that image.");
    }
  }

  // Clear the new or existing photo
  function clearPhoto() {
    setPhoto(null);
    setRemoved(Boolean(recipe?.imageUrl?.[0]));
    setPreview(null);
    if (fileInput.current) fileInput.current.value = "";
  }
  const [pending, startTransition] = useTransition();
  const [touched, setTouched] = useState(false);
  const minutesValue = Number(cookMinutes);
  const fieldErrors = {
    title: title.trim() ? null : "Add a recipe name.",
    minutes: minutesValue > 0 ? null : "Enter a cook time greater than 0.",
    servings: !servings.trim() || Number(servings) >= 1 ? null : "At least 1 serving.",
    cost: !cost.trim() || Number(cost) >= 0 ? null : "Cost can't be negative.",
  };
  const invalid = Object.values(fieldErrors).some(Boolean);

  const updateIngredient = (id: string, patch: Partial<Ingredient>) =>
    setIngredients((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  function submit() {
    const minutes = Number(cookMinutes) || 0;
    setTouched(true);
    if (invalid) return; // the fields show what's missing
    setError(null);

    const values: RecipeFormValues = {
      title: title.trim(),
      notes,
      mealType,
      difficulty,
      ingredients: ingredients.filter((i) => i.name.trim()),
      cookMinutes: Math.round(minutes),
      needsOvernightRest: overnight,
      servings: servings.trim() ? Number(servings) : null,
      date,
      estimatedCost: cost.trim() ? Number(cost) : null,
    };

    startTransition(async () => {
      let saved = false;
      setDismissLocked(true); // block overlay click / Esc while saving
      try {
        let image: RecipeImageChange = null;
        if (photo) {
          image = new FormData();
          image.append("file", photo);
        } else if (removed) image = "remove";
        await onSave(recipe?.id ?? crypto.randomUUID(), values, image);
        saved = true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't save the recipe.");
      } finally {
        setDismissLocked(false); // always unlock, or the modal can't be closed
      }
      if (saved) onOpenChange(false);
    });
  }

  return (
    <>
      <ModalHeader
        icon={<UtensilsCrossed />}
        color={RECIPE_COLOR}
        title={editing ? "Edit recipe" : "Add recipe"}
        subtitle="Photo, ingredients and notes. Only the name and cook time are required."
      />

      <ModalBody>
        {/* Photo: click or drop to upload */}
        <div>
          <span className={label}>Photo</span>
          <input ref={fileInput} type="file" accept={ACCEPT} className="sr-only" id="r-photo"
            onChange={(e) => pick(e.target.files?.[0])} />
          {preview ? (
            <div className="group relative h-48 overflow-hidden rounded-xl border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element -- often a blob: URL of the file just picked, which next/image can't optimise */}
              <img src={preview} alt="Recipe photo preview" className="h-full w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-gradient-to-t from-black/70 to-transparent p-3">
                <label htmlFor="r-photo" className="cursor-pointer rounded-lg bg-foreground/15 px-4 py-2 text-sm text-white backdrop-blur transition hover:bg-foreground/25">
                  Replace
                </label>
                <button type="button" onClick={clearPhoto} aria-label="Remove photo"
                  className="grid size-9 place-items-center rounded-full bg-foreground/15 text-white backdrop-blur transition hover:bg-destructive/60">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ) : (
            <label htmlFor="r-photo"
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
              className={`flex h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-sm transition ${
                dragging ? "border-primary/60 bg-primary/10 text-brand" : "border-border text-muted-foreground hover:border-border hover:text-foreground/80"
              }`}>
              <ImagePlus className="size-6" aria-hidden />
              <span>Click or drop a photo</span>
              <span className="text-xs text-muted-foreground/75">JPG, PNG or WebP · resized automatically</span>
            </label>
          )}
        </div>

        <div>
          <label htmlFor="r-title" className={label}>Recipe name</label>
          <input id="r-title" value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Sheet-pan harissa chicken" autoFocus={autoFocus} aria-invalid={touched && !!fieldErrors.title}
            className={cn(field, touched && fieldErrors.title && fieldInvalid)} />
          <FieldMessage error={touched && fieldErrors.title} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="r-meal" className={label}>Meal type</label>
            <Select value={mealType} onValueChange={(v) => setMealType(v as MealType)}>
              <SelectTrigger id="r-meal" className={modalSelect}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={modalSelectContent}>
                {MEAL_TYPES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {MEAL_META[m].icon} {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label htmlFor="r-diff" className={label}>Difficulty</label>
            <Select value={difficulty} onValueChange={(v) => setDifficulty(v as Difficulty)}>
              <SelectTrigger id="r-diff" className={`${modalSelect} capitalize`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={modalSelectContent}>
                {DIFFICULTIES.map((d) => (
                  <SelectItem key={d} value={d} className="capitalize">
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="r-time" className={label}>Cook (min)</label>
            <input id="r-time" type="number" min={1} value={cookMinutes} onChange={(e) => setCookMinutes(e.target.value)}
              aria-invalid={touched && !!fieldErrors.minutes} className={cn(field, touched && fieldErrors.minutes && fieldInvalid)} />
            <FieldMessage error={touched && fieldErrors.minutes} />
          </div>
          <div>
            <label htmlFor="r-serv" className={label}>Servings</label>
            <input id="r-serv" type="number" min={1} value={servings} onChange={(e) => setServings(e.target.value)} placeholder="–"
              aria-invalid={touched && !!fieldErrors.servings} className={cn(field, touched && fieldErrors.servings && fieldInvalid)} />
            <FieldMessage error={touched && fieldErrors.servings} />
          </div>
          <div>
            <label htmlFor="r-date" className={label}>Planned for</label>
            <DatePicker id="r-date" value={date} onChange={setDate} />
          </div>
        </div>

        <div>
          <label htmlFor="r-cost" className={label}>Estimated cost (€)</label>
          <input id="r-cost" type="number" min={0} step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="e.g. 12.50"
            aria-invalid={touched && !!fieldErrors.cost} className={cn(field, touched && fieldErrors.cost && fieldInvalid)} />
          <FieldMessage error={touched && fieldErrors.cost} />
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5 text-sm">
          <span>
            <span className="block font-medium text-foreground">Needs an overnight rest</span>
            <span className="block text-xs text-muted-foreground">Shown as &ldquo;Overnight&rdquo; instead of a cook time</span>
          </span>
          <Switch checked={overnight} onCheckedChange={setOvernight} aria-label="Needs an overnight rest" />
        </label>

        <div>
          <span className={label}>Ingredients</span>
          <div className="space-y-2">
            {ingredients.map((i) => (
              <div key={i.id} className="flex gap-2">
                <input aria-label="Amount" value={i.amount} onChange={(e) => updateIngredient(i.id, { amount: e.target.value })}
                  placeholder="200 g" className={`${field} w-28`} />
                <input aria-label="Ingredient" value={i.name} onChange={(e) => updateIngredient(i.id, { name: e.target.value })}
                  placeholder="White miso" className={field} />
                <button type="button" aria-label="Remove ingredient" onClick={() => setIngredients((l) => l.filter((x) => x.id !== i.id))}
                  className="grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground">
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setIngredients((l) => [...l, { id: crypto.randomUUID(), name: "", amount: "" }])}
            className="mt-2 flex items-center gap-1.5 text-sm text-brand hover:text-brand">
            <Plus className="size-4" /> Add ingredient
          </button>
        </div>

        <div>
          <label htmlFor="r-notes" className={label}>Notes</label>
          <textarea id="r-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="Steps, tips, swaps…" className={`${modalTextarea} resize-y`} />
        </div>
      </ModalBody>

      <ModalFooter error={error}>
        <ModalButton variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
          Cancel
        </ModalButton>
        <ModalButton accent={RECIPE_COLOR} onClick={submit} loading={pending}>
          {pending ? "Saving…" : editing ? "Save changes" : "Save recipe"}
        </ModalButton>
      </ModalFooter>
    </>
  );
}