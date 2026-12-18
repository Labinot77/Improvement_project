import { Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { BAR, CHIP, CHIP_OFF, CHIP_ON, CONTROLS, COUNT, PILL, SCROLLER, SEARCH_INPUT, SEARCH_WRAP, SELECT, STATUS, TRACK } from "./styles";

/**
 * The filter bar before its list arrives: the real chip labels, search box and extra controls
 * (same classes as FilterBar), with bones only where data goes (counts, result line).
 */
export function FilterBarSkeleton({ labels, counts = false, placeholder, select }: { labels: string[]; counts?: boolean; placeholder: string; /** label of a Sort-style select, if the bar has one */ select?: string }) {
  return (
    <div className="space-y-3" aria-hidden>
      <div className={BAR}>
        <div className={SCROLLER}>
          <div className={TRACK}>
            {labels.map((l, i) => (
              <span key={l} className={`${CHIP} ${i === 0 ? CHIP_ON : CHIP_OFF}`}>
                {i === 0 && <span className={PILL} />}
                <span className="relative">{l}</span>
                {counts && (
                  <span className={COUNT}>
                    <Skeleton className="h-3 w-3.5 rounded-sm" />
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
        <div className={CONTROLS}>
          <div className={SEARCH_WRAP}>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <div className={`${SEARCH_INPUT} flex items-center text-muted-foreground/75`}>{placeholder}</div>
          </div>
          {select && <div className={`${SELECT} flex items-center`}>{select}</div>}
        </div>
      </div>
      <div className={STATUS}>
        <Skeleton className="h-3.5 w-40" />
      </div>
    </div>
  );
}
