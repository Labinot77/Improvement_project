import { PAGE } from "@/constants/ui";
import { Loading } from "@/app/components/loading";
import { Overview } from "./components/home/Overview";

// Shown the moment you open the Overview: the same page the server then streams, with every
// card as a placeholder, so the page taking over changes nothing on screen
export default function OverviewLoading() {
  return (
    <Loading what="your overview" className={PAGE}>
      <Overview loading />
    </Loading>
  );
}
