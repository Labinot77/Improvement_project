import { PAGE } from "@/constants/ui";
import { Fresh } from "@/app/components/loading/Fresh";
import { ACTIVITY_TABS, type ActivityTab } from "@/constants/fitness";
import { ActivityView } from "./components/ActivityView";

// Physical activity: Start workout up top, then tabs (?tab=… keeps your place on refresh and Back)
export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const current = ACTIVITY_TABS.find((t) => t.id === tab)?.id ?? ("train" as ActivityTab);
  return (
    <div className={PAGE}>
      <ActivityView tab={current} />
      <Fresh />
    </div>
  );
}
