import { PAGE } from "@/constants/ui";
import { Loading } from "@/app/components/loading";
import { SleepView } from "./components/SleepView";

// Shown the moment you open Sleep: the same page the server then streams, with placeholders
export default function SleepLoading() {
  return (
    <Loading what="sleep" className={PAGE}>
      <SleepView loading />
    </Loading>
  );
}
