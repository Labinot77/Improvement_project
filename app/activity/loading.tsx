import { PAGE } from "@/constants/ui";
import { Loading } from "@/app/components/loading";
import { ActivityView } from "./components/ActivityView";

// Shown the moment you open Physical Activity: the same page the server then streams, with placeholders
export default function ActivityLoading() {
  return (
    <Loading what="workouts" className={PAGE}>
      <ActivityView loading />
    </Loading>
  );
}
