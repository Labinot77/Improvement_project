import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { JournalHero } from "./components/Hero";
import { PAGE } from "@/constants/ui";

// Journal shell: the hero stays mounted; the list (with its own filters and search) is the page
export default function JournalLayout({ children }: { children: ReactNode }) {
  return (
    <main className={PAGE}>
      <Suspense fallback={<Skeleton className="h-[28rem] rounded-xl" />}>
        <JournalHero />
      </Suspense>
      {children}
    </main>
  );
}
