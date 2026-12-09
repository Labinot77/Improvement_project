import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import { setCompleted } from "@/app/progress/store/main";

/*
 * A button on a system notification (Android, desktop Chrome/Edge; iOS shows no buttons).
 * The service worker calls this with your session cookie, so "Mark done" works without
 * opening the app.
 *
 *   POST { id: <notification id>, action: "done" }
 *     → completes the task (or that occurrence of a recurring one) and marks the notification read.
 *
 * Same-origin only; the notification must be yours (row-level security on notifications).
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return Response.json({ error: "Not allowed" }, { status: 403 });

  const user = await getUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { id?: unknown; action?: unknown } | null;
  const id = typeof body?.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : null;
  if (!id || body?.action !== "done") return Response.json({ error: "Unknown action" }, { status: 400 });

  const supabase = await createClient();
  const { data: n } = await supabase.from("notifications").select("id, kind, task_id, series_id, occurrence_date").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!n) return Response.json({ error: "Unknown notification" }, { status: 404 });
  if (n.kind !== "task_reminder") return Response.json({ ok: true });

  // The same task id the To-do page uses: a stored task, or one occurrence of a series
  const taskId = n.task_id ?? (n.series_id && n.occurrence_date ? `s:${n.series_id}:${n.occurrence_date}` : null);
  if (!taskId) return Response.json({ error: "That task no longer exists" }, { status: 410 });

  try {
    await setCompleted(taskId, true);
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "Couldn't complete the task" }, { status: 409 });
  }
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
  revalidatePath("/progress");
  revalidatePath("/main");
  revalidatePath("/calendar");
  return Response.json({ ok: true });
}
