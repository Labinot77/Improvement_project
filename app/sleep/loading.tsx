import { Skeleton } from "@/components/ui/skeleton";
import { PAGE } from "@/constants/ui";
import { SleepBodySkeleton } from "./components/PageSkeleton";

// Shown for the moment before the page arrives (the page then streams its own parts)
export default function Loading() {
  return (
    <div className={PAGE} aria-busy="true">
      <div className="space-y-2.5">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <SleepBodySkeleton />
    </div>
  );
}
