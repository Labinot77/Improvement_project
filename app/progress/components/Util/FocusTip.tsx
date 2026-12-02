import { FOCUS_TIPS } from "@/constants/progress/template";

export default function FocusTip() {
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000,
  );

  const tip = FOCUS_TIPS[dayOfYear % FOCUS_TIPS.length];

  return (
    <section className="rounded-xl border border-border bg-card p-6 shadow-card sm:p-8">
      <p className="text-xs font-medium text-brand">
        Focus tip
      </p>
      <p className="mt-5 text-xl leading-relaxed text-foreground">
        {tip[0]}
        <br />
        {tip[1]}
      </p>
    </section>
  );
}
