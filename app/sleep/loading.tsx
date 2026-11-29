import PageSkeleton from "@/app/components/PageSkeleton";

// Sleep placeholder: last night card, three numbers, recent nights
export default function Loading() {
  return <PageSkeleton blocks={["grid-cols-1|h-64", "grid-cols-1|h-28", "grid-cols-1|h-96"]} />;
}
