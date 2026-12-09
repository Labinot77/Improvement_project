// send-reminders: records due task reminders and delivers them as Web Push.
//
// Called two ways:
//   1. every minute by pg_cron (supabase/reminders_cron.sql), with the x-cron-secret header:
//      claims every user's due reminders (claim_due_reminders, once each ever, stamping the ones
//      it will push) and pushes them to each user's devices;
//   2. by a signed-in user (Settings › Send a test), with their own token: pushes that one test.
//
// Secrets live in Supabase Vault (never in the app or the repo) and are read at run time through
// reminders_config(), which only the service role may call: the push key pair (VAPID), its
// contact address and the scheduler's shared secret. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
// are provided by Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

type Notification = { id: string; user_id: string; kind: string; title: string; body: string; url: string; fire_at: string; status: string; channel: string | null; category?: string };
type Subscription = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; failures: number };
type Settings = { user_id: string; enabled: boolean; push: boolean; sound: boolean };

const env = (k: string) => Deno.env.get(k) ?? "";
type Config = { cron_secret: string | null; vapid_public: string | null; vapid_private: string | null; vapid_subject: string | null };
let config: Config | null = null;

/** Keys and the scheduler secret from Vault (cached while this instance lives) */
async function loadConfig(db: SupabaseClient): Promise<Config> {
  if (config) return config;
  const { data, error } = await db.rpc("reminders_config");
  if (error || !data) throw new Error(`No reminder config: ${error?.message ?? "empty"}`);
  config = data as Config;
  if (config.vapid_public && config.vapid_private) webpush.setVapidDetails(config.vapid_subject || "mailto:reminders@example.invalid", config.vapid_public, config.vapid_private);
  return config;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Push each notification to its user's devices; record the outcome */
async function pushAll(db: SupabaseClient, list: Notification[], test = false) {
  let sent = 0;
  let devices = 0;
  const users = [...new Set(list.map((n) => n.user_id))];
  if (!users.length) return { sent, devices };
  const [{ data: subs }, { data: settings }] = await Promise.all([
    db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth, failures").in("user_id", users),
    db.from("notification_settings").select("user_id, enabled, push, sound").in("user_id", users),
  ]);
  const settingsOf = new Map(((settings ?? []) as Settings[]).map((s) => [s.user_id, s]));

  for (const n of list) {
    const s = settingsOf.get(n.user_id);
    const mine = ((subs ?? []) as Subscription[]).filter((x) => x.user_id === n.user_id);
    devices += mine.length;
    // Muted or push off: nothing is sent (a test still goes out, so you can check a device)
    if (!test && (!s?.enabled || !s?.push)) {
      await db.from("notifications").update({ channel: null }).eq("id", n.id);
      continue;
    }
    const payload = JSON.stringify({ id: n.id, kind: n.kind, title: n.title, body: n.body, url: n.url, fireAt: n.fire_at, silent: s ? !s.sound : false });
    let ok = 0;
    await Promise.all(
      mine.map(async (sub) => {
        try {
          // Reminders go stale: after 10 minutes the push service drops them (they stay in the centre)
          await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 600, urgency: "high" });
          ok++;
          await db.from("push_subscriptions").update({ last_success_at: new Date().toISOString(), failures: 0 }).eq("id", sub.id);
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          // Gone (unsubscribed, uninstalled, expired): forget the device
          if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", sub.id);
          else await db.from("push_subscriptions").update({ failures: sub.failures + 1 }).eq("id", sub.id);
        }
      }),
    );
    sent += ok;
    // Delivered if any device took it; otherwise an open app may still show it
    await db
      .from("notifications")
      .update(ok ? { status: "delivered", delivered_at: new Date().toISOString(), channel: "push" } : { channel: null })
      .eq("id", n.id)
      .eq("status", "pending");
  }
  return { sent, devices };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  let cfg: Config;
  try {
    cfg = await loadConfig(db);
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
  if (!cfg.vapid_public || !cfg.vapid_private) return json({ error: "Push keys aren't set up" }, 500);

  // 1. The scheduler
  const secret = cfg.cron_secret;
  if (secret && req.headers.get("x-cron-secret") === secret) {
    const { data, error } = await db.rpc("claim_due_reminders", { p_channel: "push" });
    if (error) return json({ error: error.message }, 500);
    const claimed = (data ?? []) as Notification[];
    const result = await pushAll(db, claimed.filter((n) => n.channel === "push" && n.status === "pending"));
    return json({ claimed: claimed.length, ...result });
  }

  // 2. A signed-in user's test
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
  const user = auth?.user;
  if (!user) return json({ error: "Not signed in" }, 401);
  const body = await req.json().catch(() => ({}));
  const id = typeof body?.test === "string" ? body.test : "";
  const { data: n } = await db.from("notifications").select("id, user_id, kind, title, body, url, fire_at, status, channel").eq("id", id).eq("user_id", user.id).eq("kind", "test").maybeSingle();
  if (!n) return json({ error: "Unknown test" }, 404);
  return json(await pushAll(db, [n as Notification], true));
});
