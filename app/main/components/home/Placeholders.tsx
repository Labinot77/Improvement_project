import { Activity as ActivityIcon, BookOpen, Gauge, ListChecks, Moon, NotebookPen, ShieldCheck, UtensilsCrossed } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonRows, SkeletonText } from "@/app/components/loading";
import { cn } from "@/lib/utils";
import { Widget } from "./Widget";

/*
 * The Overview's cards before their data arrives: each is the real card (frame, icon, title,
 * link), only the content is a placeholder, sized like the loaded content on phones and desktop
 * so nothing moves when it fills in. Used by the route's loading screen and the page's own
 * fallbacks alike, so the two are the same on screen.
 */

const Ring = ({ size = "size-16" }: { size?: string }) => <Skeleton className={cn("shrink-0 rounded-full", size)} />;

export function TodayPlaceholder({ className }: { className: string }) {
  return (
    <Widget placeholder title="Today" icon={<ListChecks />} href="/progress" linkLabel="All tasks" highlight className={className} contentClassName="min-h-[395px] xl:min-h-[425px]">
      <div className="space-y-3">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-1.5 w-full rounded-full" />
      </div>
      <SkeletonRows count={4} className="-mx-1 mt-3 divide-y-0" rowClassName="px-1 py-2.5" />
      <div className="mt-5 space-y-3 border-t border-border pt-4">
        <Skeleton className="h-3 w-24" />
        <SkeletonRows count={3} lead={false} className="divide-y-0" rowClassName="py-1" />
      </div>
    </Widget>
  );
}

export function SleepPlaceholder({ className }: { className: string }) {
  return (
    <Widget placeholder title="Sleep" icon={<Moon />} href="/sleep" className={className} contentClassName="min-h-[301px] xl:min-h-[225px]">
      <SkeletonText lines={2} />
      <div className="mt-6 flex h-16 items-end gap-1.5">
        {[40, 65, 50, 80, 55, 70, 45].map((h, i) => (
          <Skeleton key={i} className="flex-1 rounded-sm" style={{ height: `${h}%` }} />
        ))}
      </div>
    </Widget>
  );
}

export function ActivityPlaceholder({ className }: { className: string }) {
  return (
    <Widget placeholder title="Activity" icon={<ActivityIcon />} href="/activity" className={className} contentClassName="min-h-[156px] xl:min-h-[225px]">
      <div className="flex items-center gap-4">
        <Ring />
        <SkeletonText lines={2} className="flex-1" />
      </div>
    </Widget>
  );
}

export function MustDoPlaceholder({ className }: { className: string }) {
  return (
    <Widget placeholder title="Non-negotiables" icon={<ShieldCheck />} href="/progress" linkLabel="Tasks" className={className} contentClassName="min-h-[116px] xl:min-h-[122px]">
      <SkeletonRows count={1} trail={false} className="divide-y-0" rowClassName="py-1.5" />
      <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
    </Widget>
  );
}

export function ScorePlaceholder({ className }: { className: string }) {
  return (
    <Widget placeholder title="Day score" icon={<Gauge />} href="#insights" linkLabel="Insights" className={className} contentClassName="min-h-[118px] xl:min-h-[122px]">
      <div className="flex items-center gap-4">
        <Ring size="size-14" />
        <SkeletonText lines={2} className="flex-1" />
      </div>
    </Widget>
  );
}

export function RecipesPlaceholder({ className }: { className: string }) {
  return (
    <Widget placeholder title="Recipes" icon={<UtensilsCrossed />} href="/recipes" linkLabel="Collection" className={className} contentClassName="min-h-[426px] xl:min-h-[258px]">
      <div className="grid gap-3 sm:grid-cols-[1.2fr_1fr]">
        <Skeleton className="h-40 rounded-lg sm:h-full" />
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-11 shrink-0 rounded-md" />
              <SkeletonText lines={2} className="flex-1" line="h-3" />
            </div>
          ))}
        </div>
      </div>
    </Widget>
  );
}

export function JournalPlaceholder({ className }: { className: string }) {
  return (
    <Widget placeholder title="Journal" icon={<NotebookPen />} href="/journal" linkLabel="Entries" className={className} contentClassName="min-h-[142px] xl:min-h-[258px]">
      <Skeleton className="h-3 w-20" />
      <SkeletonText lines={3} className="mt-3" />
    </Widget>
  );
}

export function LessonsPlaceholder({ className }: { className: string }) {
  return (
    <Widget placeholder title="Lessons" icon={<BookOpen />} href="/lessons" linkLabel="All" className={className} contentClassName="min-h-[225px] xl:min-h-[258px]">
      <div className="space-y-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3.5 w-4/5" />
          </div>
        ))}
      </div>
    </Widget>
  );
}
