import { C } from "@/lib/color";

export const ACCENT = "rgba(234,179,8,0.2)"; // amber

export const CATEGORY_META: Record<LessonCategory, { color: string; icon: string }> = {
  All:           { color: C.stone, icon: "📚" },
  Trading:       { color: C.sand, icon: "📈" },
  Life:          { color: C.sage, icon: "🌱" },
  Mindset:       { color: C.slate, icon: "🧠" },
  Health:        { color: C.sage, icon: "💪" },
  Relationships: { color: C.clay, icon: "🤝" },
  Finance:       { color: C.sand, icon: "💰" },
  Mistake:       { color: C.clay, icon: "⚠️" },
  Other:         { color: C.stone, icon: "📝" },
};

export const IMPACT_META: Record<LessonImpact, { label: string; color: string }> = {
  low:    { label: "Low",    color: C.stone },
  medium: { label: "Medium", color: C.sand },
  high:   { label: "High",   color: C.clay },
};

export const ALL_CATEGORIES: LessonCategory[] = [
  "All", "Trading", "Life", "Mindset", "Health", "Relationships", "Finance", "Mistake", "Other"
];

export const ALL_IMPACTS: LessonImpact[] = ["low", "medium", "high"];


type LessonCategory = "All" | "Trading" | "Life" | "Mindset" | "Health" | "Relationships" | "Finance" | "Mistake" | "Other";

type LessonImpact = "low" | "medium" | "high";