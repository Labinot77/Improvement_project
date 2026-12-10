import { PAGE } from "@/constants/ui";
import { TradingPageSkeleton } from "./components/PageSkeleton";

// Shown for the moment before the page arrives (the page then streams its own parts)
export default function Loading() {
  return (
    <div className={PAGE}>
      <TradingPageSkeleton />
    </div>
  );
}
