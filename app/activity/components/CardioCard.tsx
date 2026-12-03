import { CARDIO_META } from "@/constants/fitness";
import { CARD } from "@/constants/ui";
import { formatMins, type cardioSummary } from "@/app/activity/data/main";
import { tint } from "@/lib/color";

// Cardio done in the gym, per machine, last 30 days
export function CardioCard({ rows }: { rows: ReturnType<typeof cardioSummary> }) {
  const total = rows.reduce((s, r) => s + r.mins, 0);
  return (
    <section className={`${CARD} p-6 sm:p-8`}>
      <h2 className="text-lg font-semibold">Cardio</h2>
      <p className="text-sm text-muted-foreground">{total ? `${formatMins(total)} in the last 30 days` : "Last 30 days"}</p>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Add a cardio block to a workout to track it here.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {rows.map((r) => (
            <li key={r.type} className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl text-lg" style={{ background: tint(CARDIO_META[r.type].color, 12) }}>
                {CARDIO_META[r.type].icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-foreground">{r.type}</p>
                <p className="text-xs text-muted-foreground">{r.sessions} {r.sessions === 1 ? "session" : "sessions"}</p>
              </div>
              <div className="text-right">
                <p className="tabular-nums text-foreground">{formatMins(r.mins)}</p>
                {r.km > 0 && <p className="text-xs tabular-nums text-muted-foreground">{r.km} km</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
