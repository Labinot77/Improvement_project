import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { LessonsHero } from "./components/Hero";
import { PAGE } from "@/constants/ui";

// Lessons shell: the hero stays mounted; the list (with its own filters and search) is the page
export default function LessonsLayout({ children }: { children: ReactNode }) {
  return (
    <main className={PAGE}>
      <Suspense fallback={<Skeleton className="h-72 rounded-xl" />}>
        <LessonsHero />
      </Suspense>
      {children}
    </main>
  );
}
