import { Activity, BookOpen, CalendarDays, CandlestickChart, LayoutGrid, ListChecks, Moon, NotebookPen, UtensilsCrossed } from "lucide-react";

// Sidebar sections, grouped the way they show in the sidebar
export const NAV_GROUPS = [
  {
    label: "Plan",
    items: [
      { title: "Overview", href: "/main", icon: LayoutGrid },
      { title: "Calendar", href: "/calendar", icon: CalendarDays },
      { title: "To-do", href: "/progress", icon: ListChecks },
    ],
  },
  {
    label: "Reflect",
    items: [
      { title: "Journal", href: "/journal", icon: NotebookPen },
      { title: "Lessons Learned", href: "/lessons", icon: BookOpen },
    ],
  },
  {
    label: "Health",
    items: [
      { title: "Sleep", href: "/sleep", icon: Moon },
      { title: "Physical Activity", href: "/activity", icon: Activity },
      { title: "Recipes", href: "/recipes", icon: UtensilsCrossed },
    ],
  },
  {
    label: "Markets",
    items: [{ title: "Trading Journal", href: "/trading", icon: CandlestickChart }],
  },
];

/** Flat list, in sidebar order (command menu, settings, breadcrumb). */
export const NAV = NAV_GROUPS.flatMap((g) => g.items);

export const APP_NAME = "Life Tracker";
