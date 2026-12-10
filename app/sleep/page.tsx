import { PAGE } from "@/constants/ui";
import { Fresh } from "@/app/components/loading/Fresh";
import { SleepView } from "./components/SleepView";

// Sleep page: log last night, a few numbers, a week/month chart and the history.
// The header shows at once; the rest streams in when the nights are loaded.
export default function SleepPage() {
  return (
    <div className={PAGE}>
      <SleepView />
      <Fresh />
    </div>
  );
}
