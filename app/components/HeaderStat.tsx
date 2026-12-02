import type { ReactNode } from "react";
import { CARD } from "@/constants/ui";

// Small stat next to a page title (e.g. a streak)
export default function HeaderStat({ icon, value, hint }: { icon: ReactNode; value: ReactNode; hint: ReactNode }) {
  return (
    <div className={`${CARD} flex items-center gap-3 px-4 py-3`}>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/12 text-brand [&_svg]:size-4">{icon}</span>
      <div>
        <p className="text-[15px] font-medium leading-tight">{value}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}
