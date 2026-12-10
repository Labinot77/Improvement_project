import { PAGE } from "@/constants/ui";
import { Fresh } from "@/app/components/loading/Fresh";
import { Overview } from "./components/home/Overview";

// Overview: your day at a glance, one card per area, deeper insights one click away.
// Nothing here waits: the page shows at once and each card fills in when its data is ready.
export default function OverviewPage() {
  return (
    <div className={PAGE}>
      <Overview />
      <Fresh />
    </div>
  );
}
