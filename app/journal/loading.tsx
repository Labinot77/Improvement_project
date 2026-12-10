import ListSkeleton from "@/app/components/ListSkeleton";
import { JournalHeroPlaceholder } from "./components/Hero";

// Shown the moment you open Journal: the same header and list placeholders the page shows
// until its data arrives
export default function ListLoading() {
  return (
    <>
      <JournalHeroPlaceholder />
      <ListSkeleton />
    </>
  );
}
