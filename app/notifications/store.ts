import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/user/getUser_server";
import type { AppNotification, NotificationSettings, NotificationState, UpcomingReminder } from "@/types/notifications";

/*
 * Notifications (supabase/tasks_unified.sql): notification_settings (one row per user),
 * notifications (the notification centre; reminders are recorded by claim_due_reminders, never
 * by the app directly) and push_subscriptions (one per device). The private push key is only in
 * the send-reminders Edge Function's secrets.
 */

async function client() {
  const user = await getUser();
  if (!user) throw new Error("Not signed in");
  return { user, supabase: await createClient() };
}

type SettingsRow = { enabled: boolean; reminders: boolean; push: boolean; sound: boolean; muted_categories: string[]; time_zone: string };
const toSettings = (r: SettingsRow): NotificationSettings => ({
  enabled: r.enabled,
  reminders: r.reminders,
  push: r.push,
  sound: r.sound,
  mutedCategories: r.muted_categories ?? [],
  timeZone: r.time_zone,
});

type NotificationRow = {
  id: string;
  kind: AppNotification["kind"];
  title: string;
  body: string;
  url: string;
  fire_at: string;
  status: AppNotification["status"];
  delivered_at: string | null;
  channel: AppNotification["channel"];
  read_at: string | null;
  task_date: string | null;
};
const COLUMNS = "id, kind, title, body, url, fire_at, status, delivered_at, channel, read_at, task_date";
const toNotification = (r: NotificationRow): AppNotification => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  body: r.body,
  url: r.url,
  fireAt: r.fire_at,
  status: r.status,
  deliveredAt: r.delivered_at,
  channel: r.channel,
  readAt: r.read_at,
  taskDate: r.task_date,
});

const SETTINGS_COLUMNS = "enabled, reminders, push, sound, muted_categories, time_zone";

/** The user's settings, created with defaults on first use (time zone from the browser) */
export async function getSettings(timeZone?: string): Promise<NotificationSettings> {
  const { user, supabase } = await client();
  const { data, error } = await supabase.from("notification_settings").select(SETTINGS_COLUMNS).eq("user_id", user.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (data) {
    // Keep the time zone in step with the device (travel, a new phone)
    if (timeZone && data.time_zone !== timeZone) {
      const { data: updated, error: tzError } = await supabase.from("notification_settings").update({ time_zone: timeZone }).eq("user_id", user.id).select(SETTINGS_COLUMNS).single();
      if (!tzError && updated) return toSettings(updated as SettingsRow);
    }
    return toSettings(data as SettingsRow);
  }
  const { data: created, error: insertError } = await supabase
    .from("notification_settings")
    .upsert({ user_id: user.id, time_zone: timeZone ?? "UTC" }, { onConflict: "user_id", ignoreDuplicates: false })
    .select(SETTINGS_COLUMNS)
    .single();
  if (insertError) throw new Error(insertError.message);
  return toSettings(created as SettingsRow);
}

export async function updateSettings(patch: Partial<NotificationSettings>) {
  const { user, supabase } = await client();
  await getSettings();
  const row: Record<string, unknown> = {};
  if (patch.enabled !== undefined) row.enabled = patch.enabled;
  if (patch.reminders !== undefined) row.reminders = patch.reminders;
  if (patch.push !== undefined) row.push = patch.push;
  if (patch.sound !== undefined) row.sound = patch.sound;
  if (patch.mutedCategories !== undefined) row.muted_categories = patch.mutedCategories;
  if (patch.timeZone !== undefined) row.time_zone = patch.timeZone;
  const { error } = await supabase.from("notification_settings").update(row).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

/** Record every reminder that has come due (once each); then the centre, upcoming reminders and settings */
export async function sync(timeZone?: string): Promise<NotificationState> {
  const { user, supabase } = await client();
  const settings = await getSettings(timeZone);
  const claim = await supabase.rpc("claim_due_reminders");
  if (claim.error) throw new Error(claim.error.message);
  const [items, upcoming, devices] = await Promise.all([
    supabase.from("notifications").select(COLUMNS).eq("user_id", user.id).is("dismissed_at", null).order("fire_at", { ascending: false }).limit(60),
    supabase.rpc("upcoming_reminders", { p_hours: 24 }),
    supabase.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  if (items.error) throw new Error(items.error.message);
  const list = ((items.data ?? []) as NotificationRow[]).map(toNotification);
  type UpRow = { dedupe_key: string; fire_at: string; title: string; task_date: string; task_id: string | null; series_id: string | null; occurrence_date: string | null };
  return {
    settings,
    items: list,
    unread: list.filter((n) => !n.readAt).length,
    upcoming: ((upcoming.data ?? []) as UpRow[]).map((u) => ({
      key: u.dedupe_key,
      fireAt: u.fire_at,
      title: u.title,
      taskDate: u.task_date,
      url: `/progress?task=${u.task_id ?? `s:${u.series_id}:${u.occurrence_date}`}&date=${u.task_date}`,
    })) satisfies UpcomingReminder[],
    pushDevices: devices.count ?? 0,
  };
}

/** The app showed these (an in-app alert, or a system notification from the page) */
export async function markShown(ids: string[], channel: "in_app" | "system") {
  const { user, supabase } = await client();
  const { error } = await supabase
    .from("notifications")
    .update({ status: "delivered", delivered_at: new Date().toISOString(), channel })
    .in("id", ids)
    .eq("user_id", user.id)
    .eq("status", "pending");
  if (error) throw new Error(error.message);
}

export async function setRead(ids: string[] | "all", read: boolean) {
  const { user, supabase } = await client();
  let q = supabase.from("notifications").update({ read_at: read ? new Date().toISOString() : null }).eq("user_id", user.id);
  q = ids === "all" ? q.is("read_at", null).is("dismissed_at", null) : q.in("id", ids);
  const { error } = await q;
  if (error) throw new Error(error.message);
}

/** Dismissed entries leave the centre (the record stays, so the reminder isn't sent again) */
export async function dismiss(ids: string[] | "all") {
  const { user, supabase } = await client();
  const now = new Date().toISOString();
  let q = supabase.from("notifications").update({ dismissed_at: now, read_at: now }).eq("user_id", user.id).is("dismissed_at", null);
  if (ids !== "all") q = q.in("id", ids);
  const { error } = await q;
  if (error) throw new Error(error.message);
}

export async function savePushSubscription(s: { endpoint: string; p256dh: string; auth: string; userAgent: string | null }) {
  const { user, supabase } = await client();
  const { error } = await supabase
    .from("push_subscriptions")
    .upsert({ user_id: user.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, user_agent: s.userAgent, failures: 0 }, { onConflict: "endpoint" });
  if (error) throw new Error(error.message);
}

export async function removePushSubscription(endpoint: string) {
  const { user, supabase } = await client();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

/**
 * A test: recorded in the centre, then sent as a push to this user's devices by the Edge Function
 * (which holds the private key). Returns how many devices got it, or why push isn't available.
 */
export async function sendTest(): Promise<{ sent: number; devices: number; pushError: string | null }> {
  const { user, supabase } = await client();
  const now = new Date();
  const { data, error } = await supabase
    .from("notifications")
    .insert({ user_id: user.id, kind: "test", title: "Test notification", body: "Reminders will look like this.", url: "/settings#notifications", fire_at: now.toISOString(), status: "pending", dedupe_key: `test:${now.getTime()}` })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const res = await supabase.functions.invoke("send-reminders", { body: { test: data.id } });
  if (res.error) return { sent: 0, devices: 0, pushError: "The push service isn't reachable right now. The test still shows in the app." };
  const out = (res.data ?? {}) as { sent?: number; devices?: number };
  return { sent: out.sent ?? 0, devices: out.devices ?? 0, pushError: null };
}
