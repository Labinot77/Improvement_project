import { Skeleton } from "@/components/ui/skeleton";
import { PAGE } from "@/constants/ui";

type Props = { blocks: string[] }; // tailwind grid/height classes per row

// Generic page placeholder: header, then rows of card-shaped blocks
export default function PageSkeleton({ blocks }: Props) {
  return (
    <div className={PAGE} aria-busy="true">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <Skeleton className="h-9 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-14 w-52 rounded-xl" />
      </div>
      {blocks.map((row, i) => {
        const [cols, height] = row.split("|");
        const count = Number(cols.match(/cols-(\d)/g)?.pop()?.slice(5) ?? 1);
        return (
          <div key={i} className={`grid gap-5 ${cols}`}>
            {Array.from({ length: count }, (_, j) => (
              <Skeleton key={j} className={`${height} rounded-xl`} />
            ))}
          </div>
        );
      })}
    </div>
  );
}
