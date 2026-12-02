import { C } from "@/lib/color";

export const ACCENT = "rgba(234,179,8,0.2)"; // amber

export const CATEGORY_META: Record<LessonCategory, { color: string; icon: string }> = {
  All:           { color: C.tone5, icon: "📚" },
  Trading:       { color: C.tone2, icon: "📈" },
  Life:          { color: C.brand, icon: "🌱" },
  Mindset:       { color: C.tone3, icon: "🧠" },
  Health:        { color: C.brand, icon: "💪" },
  Relationships: { color: C.tone4, icon: "🤝" },
  Finance:       { color: C.tone2, icon: "💰" },
  Mistake:       { color: C.tone4, icon: "⚠️" },
  Other:         { color: C.tone5, icon: "📝" },
};

export const IMPACT_META: Record<LessonImpact, { label: string; color: string }> = {
  low:    { label: "Low",    color: C.tone5 },
  medium: { label: "Medium", color: C.tone2 },
  high:   { label: "High",   color: C.tone4 },
};

export const ALL_CATEGORIES: LessonCategory[] = [
  "All", "Trading", "Life", "Mindset", "Health", "Relationships", "Finance", "Mistake", "Other"
];

export const ALL_IMPACTS: LessonImpact[] = ["low", "medium", "high"];


type LessonCategory = "All" | "Trading" | "Life" | "Mindset" | "Health" | "Relationships" | "Finance" | "Mistake" | "Other";

type LessonImpact = "low" | "medium" | "high";