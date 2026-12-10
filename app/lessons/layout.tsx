import type { ReactNode } from "react";
import { PAGE } from "@/constants/ui";

// Lessons shell. The header lives in the page (not here), so opening Lessons starts at the
// top: Next.js scrolls a newly loaded page into view, which skipped a header kept in the layout.
export default function LessonsLayout({ children }: { children: ReactNode }) {
  return <main className={PAGE}>{children}</main>;
}
