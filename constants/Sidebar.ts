import { Activity, BookOpen, LayoutGrid, ListChecks, Moon, NotebookPen, UtensilsCrossed } from "lucide-react";

// Sidebar sections, in order
export const NAV = [
  { title: "Dashboard", href: "/main", icon: LayoutGrid },
  { title: "To-do", href: "/progress", icon: ListChecks },
  { title: "Journal", href: "/journal", icon: NotebookPen },
  { title: "Recipes", href: "/recipes", icon: UtensilsCrossed },
  { title: "Sleep", href: "/sleep", icon: Moon },
  { title: "Physical Activity", href: "/activity", icon: Activity },
  { title: "Lessons Learned", href: "/lessons", icon: BookOpen },
];

export const APP_NAME = "Life Tracker";
