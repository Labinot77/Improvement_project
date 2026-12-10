import { PAGE } from "@/constants/ui";
import { Loading } from "@/app/components/loading";
import { TradingPageSkeleton } from "./components/PageSkeleton";

// Shown the moment you open Trading: the same placeholder the page shows until the workspace is known
export default function TradingLoading() {
  return (
    <Loading what="trades" className={PAGE}>
      <TradingPageSkeleton />
    </Loading>
  );
}
