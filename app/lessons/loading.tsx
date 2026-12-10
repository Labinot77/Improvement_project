import ListSkeleton from "@/app/components/ListSkeleton";
import { LessonsHeroPlaceholder } from "./components/Hero";

// Shown the moment you open Lessons: the same header and list placeholders the page shows
// until its data arrives
export default function ListLoading() {
  return (
    <>
      <LessonsHeroPlaceholder />
      <ListSkeleton toolbar="h-[100px] lg:h-[86px]" />
    </>
  );
}
