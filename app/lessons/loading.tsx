import ListSkeleton from "@/app/components/ListSkeleton";
import { LessonsFilterSkeleton } from "./components/FilterSkeleton";
import { LessonsHeroPlaceholder } from "./components/Hero";

// Shown the moment you open Lessons: the same header and list placeholders the page shows
// until its data arrives
export default function ListLoading() {
  return (
    <>
      <LessonsHeroPlaceholder />
      <ListSkeleton toolbar={<LessonsFilterSkeleton />} />
    </>
  );
}
