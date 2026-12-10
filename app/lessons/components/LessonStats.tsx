"use client"

import { Skeleton } from "@/components/ui/skeleton";


interface LessonStatsProps {
  /** null while loading: placeholders in the same spot */
  totalLessons: number | null;
  categoryCount: number | null;
}

const Num = ({ n }: { n: number | null }) => (n == null ? <Skeleton className="my-1 h-7 w-10" /> : <span className="reveal block">{n}</span>);

export function LessonStats({
  totalLessons,
  categoryCount,
}: LessonStatsProps) {
  return (
     <div className="flex shrink-0 items-center gap-6 self-start rounded-xl bg-foreground/[0.04] px-6 py-5 md:self-auto">
    <div>
      <div className="text-3xl font-semibold tabular-nums">
        <Num n={totalLessons} />
      </div>
      <p className="text-sm text-muted-foreground">Lessons</p>
    </div>

    <div className="h-10 w-px bg-foreground/10" />

    <div>
      <div className="text-3xl font-semibold tabular-nums">
        <Num n={categoryCount} />
      </div>
      <p className="text-sm text-muted-foreground">Categories</p>
    </div>
  </div>
  );
}