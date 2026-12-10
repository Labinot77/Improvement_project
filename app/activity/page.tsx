import { PAGE } from "@/constants/ui";
import { Fresh } from "@/app/components/loading/Fresh";
import { ActivityView } from "./components/ActivityView";

// Physical activity: this week up top, then the week and program, then history beside insights.
// The header shows at once; each part streams in with its data.
export default function ActivityPage() {
  return (
    <div className={PAGE}>
      <ActivityView />
      <Fresh />
    </div>
  );
}
