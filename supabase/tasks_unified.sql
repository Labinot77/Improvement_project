-- Unified tasks (non-negotiables are tasks), recurring tasks, reminders and notifications.
--
-- Tasks
--   tasks          one-off tasks (as before) AND per-occurrence state of recurring tasks:
--                  a row with series_id + occurrence_date exists only when that occurrence
--                  was completed, edited on its own (detached) or deleted on its own (cancelled).
--   task_series    the definition of a recurring task. Occurrences are calculated for the
--                  dates being looked at (never generated ahead), so there's nothing to clean up
--                  and no duplicates: (series_id, occurrence_date) is unique.
--   non_negotiable is just a flag on both. The old routine_items / routine_checks are copied
--                  into weekly non-negotiable series (identical titles on several weekdays become
--                  one series) and their ticks into completed occurrences. The old tables are left
--                  untouched as a backup; the app no longer reads them.
--
-- Reminders
--   Each task / series can have one reminder: N minutes before its start time, or at a time of
--   day (optionally some days before). Reminder instants are calculated in the user's time zone
--   (notification_settings.time_zone), so daylight-saving changes are handled by Postgres.
--   claim_due_reminders() records every due reminder exactly once (unique dedupe_key) in
--   notifications. It's run every minute by the send-reminders Edge Function (which then sends
--   Web Push) and by the app while it's open (in-app alerts). Muted reminders are still recorded.

/* ------------------------------- Task series ------------------------------- */

create table public.task_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 5000),
  category text not null default 'Personal' check (char_length(category) <= 40),
  priority smallint check (priority between 1 and 3),
  non_negotiable boolean not null default false,
  all_day boolean not null default true,
  start_time time,
  end_time time,
  -- Recurrence: every `interval` days / weeks / months from start_date
  freq text not null check (freq in ('daily', 'weekly', 'monthly')),
  interval smallint not null default 1 check (interval between 1 and 365),
  -- 0 = Monday … 6 = Sunday. Weekly: which days (empty = start_date's weekday). Daily: optional filter.
  weekdays smallint[] not null default '{}' check (weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  -- Monthly: which days of the month (empty = start_date's day). 29–31 fall on the last day of shorter months.
  month_days smallint[] not null default '{}' check (month_days <@ array[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31]::smallint[]),
  start_date date not null,
  until date,
  count integer check (count between 1 and 1000),
  -- Reminder: minutes before the start time, or at reminder_time (reminder_days_before days earlier)
  reminder_offset integer check (reminder_offset between 0 and 10080),
  reminder_days_before smallint not null default 0 check (reminder_days_before between 0 and 365),
  reminder_time time,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_series_schedule check ((all_day and start_time is null and end_time is null) or (not all_day and start_time is not null)),
  constraint task_series_time_order check (all_day or end_time is null or end_time > start_time),
  constraint task_series_until check (until is null or until >= start_date),
  constraint task_series_reminder check (reminder_offset is null or start_time is not null)
);
create index task_series_user on public.task_series (user_id, start_date);

alter table public.task_series enable row level security;
create policy "task_series: own rows" on public.task_series
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

/* ---------------------------------- Tasks ---------------------------------- */

alter table public.tasks
  add column non_negotiable boolean not null default false,
  add column series_id uuid references public.task_series (id) on delete cascade,
  add column occurrence_date date,
  add column detached boolean not null default false,
  add column cancelled boolean not null default false,
  add column reminder_offset integer check (reminder_offset between 0 and 10080),
  add column reminder_days_before smallint not null default 0 check (reminder_days_before between 0 and 365),
  add column reminder_time time,
  add column updated_at timestamptz not null default now();

alter table public.tasks
  add constraint tasks_occurrence check ((series_id is null) = (occurrence_date is null)),
  add constraint tasks_reminder check (reminder_offset is null or start_time is not null);
-- A start time alone is allowed now (an end time / duration is optional)
alter table public.tasks drop constraint if exists tasks_schedule;
alter table public.tasks add constraint tasks_schedule check ((all_day and start_time is null and end_time is null) or (not all_day and start_time is not null));
alter table public.tasks drop constraint if exists tasks_time_order;
alter table public.tasks add constraint tasks_time_order check (all_day or end_time is null or end_date is not null or end_time > start_time);

create unique index tasks_series_occurrence on public.tasks (series_id, occurrence_date) where series_id is not null;
create index if not exists tasks_day on public.tasks (day_id);
-- Unique: ensureDay() upserts with onConflict (user_id, date), which needs a unique index.
create unique index if not exists days_user_date on public.days (user_id, date);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger tasks_touch before update on public.tasks for each row execute function public.touch_updated_at();
create trigger task_series_touch before update on public.task_series for each row execute function public.touch_updated_at();

/* ------------------------------- Recurrence -------------------------------- */
-- Kept identical to lib/recurrence.ts (the app's copy). Weeks start on Monday.

-- Does the rule match date d (ignoring until / count)?
create or replace function public.task_series_rule_match(s public.task_series, d date)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  wd smallint := (extract(isodow from d)::int - 1);
  last_day int;
  months int;
begin
  if d < s.start_date then return false; end if;
  if s.freq = 'daily' then
    return (d - s.start_date) % s.interval = 0
      and (cardinality(s.weekdays) = 0 or wd = any (s.weekdays));
  elsif s.freq = 'weekly' then
    return wd = any (case when cardinality(s.weekdays) > 0 then s.weekdays else array[(extract(isodow from s.start_date)::int - 1)::smallint] end)
      and ((date_trunc('week', d)::date - date_trunc('week', s.start_date)::date) / 7) % s.interval = 0;
  else -- monthly
    months := (extract(year from d)::int * 12 + extract(month from d)::int) - (extract(year from s.start_date)::int * 12 + extract(month from s.start_date)::int);
    if months % s.interval <> 0 then return false; end if;
    last_day := extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int;
    return exists (
      select 1 from unnest(case when cardinality(s.month_days) > 0 then s.month_days else array[extract(day from s.start_date)::smallint] end) m
      where least(m::int, last_day) = extract(day from d)::int
    );
  end if;
end;
$$;

-- Is d an occurrence of the series (rule, until and count)?
create or replace function public.task_series_occurs(s public.task_series, d date)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare n int;
begin
  if d < s.start_date or (s.until is not null and d > s.until) then return false; end if;
  if not public.task_series_rule_match(s, d) then return false; end if;
  if s.count is null then return true; end if;
  select count(*) into n
  from generate_series(s.start_date, d - 1, interval '1 day') g
  where public.task_series_rule_match(s, g::date);
  return n < s.count;
end;
$$;

/* --------------------- Non-negotiables become tasks ---------------------- */

-- One weekly non-negotiable series per (user, title), on all the weekdays it had
with groups as (
  select r.user_id, r.title, array_agg(distinct r.weekday order by r.weekday) as weekdays, min(r.position) as position, min(r.created_at) as created_at,
         least(min(r.created_at)::date, (select min(c.date) from public.routine_checks c join public.routine_items r2 on r2.id = c.item_id where r2.user_id = r.user_id and r2.title = r.title)) as start_date
  from public.routine_items r
  group by r.user_id, r.title
)
insert into public.task_series (user_id, title, category, non_negotiable, freq, interval, weekdays, start_date, position, created_at)
select user_id, title, 'Personal', true, 'weekly', 1, weekdays::smallint[], start_date, position, created_at from groups;

-- Their ticks become completed occurrences (each on its own date's day row)
insert into public.days (user_id, date)
select distinct c.user_id, c.date
from public.routine_checks c
where not exists (select 1 from public.days d where d.user_id = c.user_id and d.date = c.date);

insert into public.tasks (user_id, day_id, title, category, completed, non_negotiable, series_id, occurrence_date, created_at)
select distinct on (s.id, c.date)
  c.user_id,
  (select d.id from public.days d where d.user_id = c.user_id and d.date = c.date order by d.created_at limit 1),
  s.title, s.category, true, true, s.id, c.date, c.created_at
from public.routine_checks c
join public.routine_items r on r.id = c.item_id
join public.task_series s on s.user_id = r.user_id and s.title = r.title and s.non_negotiable
order by s.id, c.date, c.created_at;

/* --------------------------- Notification settings -------------------------- */

create table public.notification_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- false = muted: reminders are still recorded (notification centre) but not delivered
  enabled boolean not null default true,
  -- false = no task reminders at all
  reminders boolean not null default true,
  -- false = no browser / push notifications (in-app only)
  push boolean not null default true,
  sound boolean not null default true,
  -- task categories whose reminders are recorded silently
  muted_categories text[] not null default '{}',
  time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  muted_at timestamptz,
  -- Reminders count from here (set when reminders are turned on), so turning them on never
  -- produces a backlog of old "missed" ones
  reminders_since timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
create policy "notification_settings: own row" on public.notification_settings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create trigger notification_settings_touch before update on public.notification_settings for each row execute function public.touch_updated_at();

-- Only real time zone names (an invalid one would break reminder times)
create or replace function public.notification_settings_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'Unknown time zone %', new.time_zone using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    if new.enabled is distinct from old.enabled then
      new.muted_at := case when new.enabled then null else now() end;
    end if;
    if new.reminders and not old.reminders then
      new.reminders_since := now();
    end if;
  end if;
  return new;
end;
$$;
create trigger notification_settings_check before insert or update on public.notification_settings for each row execute function public.notification_settings_check();

/* ---------------------------- Push subscriptions ---------------------------- */
-- One row per device / browser. The keys here are the browser's public keys for encrypting a
-- message to it; the server's private VAPID key lives only in the Edge Function's secrets.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  user_agent text check (char_length(user_agent) <= 400),
  created_at timestamptz not null default now(),
  last_success_at timestamptz,
  failures integer not null default 0
);
create index push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "push_subscriptions: own rows" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

/* ------------------------------ Notifications ------------------------------ */
-- The notification centre. One row per reminder that came due (or test), never deleted by the
-- system. status: pending (due, not yet delivered) · delivered (push sent or shown in the app)
-- · missed (came due while nothing could deliver it) · muted (recorded while muted).

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'task_reminder' check (kind in ('task_reminder', 'test')),
  task_id uuid references public.tasks (id) on delete set null,
  series_id uuid references public.task_series (id) on delete set null,
  occurrence_date date,
  task_date date,
  title text not null check (char_length(title) <= 200),
  body text not null default '' check (char_length(body) <= 500),
  url text not null default '/progress' check (url ~ '^/'),
  fire_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'delivered', 'missed', 'muted')),
  delivered_at timestamptz,
  channel text check (channel in ('push', 'in_app', 'system')),
  read_at timestamptz,
  dismissed_at timestamptz,
  dedupe_key text not null check (char_length(dedupe_key) <= 200),
  created_at timestamptz not null default now(),
  constraint notifications_once unique (user_id, dedupe_key)
);
create index notifications_user_recent on public.notifications (user_id, fire_at desc) where dismissed_at is null;
create index notifications_pending on public.notifications (fire_at) where status = 'pending';

alter table public.notifications enable row level security;
create policy "notifications: read own" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: update own" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: delete own" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
-- The app may only add test notifications itself; reminders come from claim_due_reminders()
create policy "notifications: add test" on public.notifications for insert to authenticated with check (user_id = (select auth.uid()) and kind = 'test');

/* ------------------------------ Reminder logic ------------------------------ */

-- Every reminder of one user that falls in [p_from, p_to): one-off tasks, occurrences edited on
-- their own, and occurrences of recurring tasks. Skips completed, deleted and cancelled ones.
create or replace function public.reminder_candidates(p_user uuid, p_from timestamptz, p_to timestamptz)
returns table (
  dedupe_key text, fire_at timestamptz, task_id uuid, series_id uuid, occurrence_date date, task_date date,
  title text, category text, start_time time, set_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  with tz as (
    select coalesce((select ns.time_zone from public.notification_settings ns where ns.user_id = p_user), 'UTC') as name
  ),
  span as (
    select (p_from at time zone tz.name)::date - 1 as lo, (p_to at time zone tz.name)::date + 1 as hi, tz.name as tz from tz
  )
  -- One-off tasks and detached occurrences carry their own reminder
  select
    'task:' || t.id || ':' || extract(epoch from f.fire_at)::bigint,
    f.fire_at, t.id, t.series_id, t.occurrence_date, d.date, t.title, t.category, t.start_time,
    greatest(t.created_at, t.updated_at)
  from span
  join public.days d on d.user_id = p_user and d.date between span.lo and span.hi + 366
  join public.tasks t on t.day_id = d.id
  cross join lateral (
    select case
      when t.reminder_offset is not null and t.start_time is not null then ((d.date + t.start_time) at time zone span.tz) - make_interval(mins => t.reminder_offset)
      when t.reminder_time is not null then (((d.date - t.reminder_days_before) + t.reminder_time) at time zone span.tz)
    end as fire_at
  ) f
  where t.user_id = p_user
    and (t.series_id is null or t.detached)
    and not t.cancelled
    and not coalesce(t.completed, false)
    and f.fire_at >= p_from and f.fire_at < p_to
  union all
  -- Occurrences of recurring tasks (dates worked out from the rule)
  select
    'series:' || s.id || ':' || g.d::date || ':' || extract(epoch from f.fire_at)::bigint,
    f.fire_at, null::uuid, s.id, g.d::date, g.d::date, s.title, s.category, s.start_time,
    s.updated_at
  from span
  join public.task_series s on s.user_id = p_user and (s.reminder_offset is not null or s.reminder_time is not null)
  cross join lateral generate_series(
    greatest(span.lo, s.start_date),
    least(span.hi + case when s.reminder_offset is not null then ceil(s.reminder_offset / 1440.0)::int else s.reminder_days_before end, coalesce(s.until, 'infinity'::date)),
    interval '1 day'
  ) g(d)
  cross join lateral (
    select case
      when s.reminder_offset is not null then ((g.d::date + s.start_time) at time zone span.tz) - make_interval(mins => s.reminder_offset)
      else (((g.d::date - s.reminder_days_before) + s.reminder_time) at time zone span.tz)
    end as fire_at
  ) f
  where f.fire_at >= p_from and f.fire_at < p_to
    and public.task_series_occurs(s, g.d::date)
    and not exists (
      select 1 from public.tasks t
      where t.series_id = s.id and t.occurrence_date = g.d::date and (t.detached or t.cancelled or coalesce(t.completed, false))
    );
$$;

-- Record every reminder that has come due, once. Returns the rows it added.
-- Signed-in users claim their own; the Edge Function (service role, p_channel 'push') claims
-- everyone's and marks the ones it will push.
-- A reminder is only recorded if it was set before it came due (adding a task for this morning
-- doesn't produce an instant "missed" alert). Muted → recorded as muted. More than 10 minutes
-- late (nothing was running to deliver it) → recorded as missed, never pushed.
create or replace function public.claim_due_reminders(p_now timestamptz default now(), p_channel text default null)
returns setof public.notifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null and coalesce(auth.role(), '') <> 'service_role' and session_user not in ('postgres', 'supabase_admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  -- Only the server's clock counts for a signed-in user (p_now is for the scheduler and tests),
  -- and only the scheduler claims for push
  if v_user is not null then p_now := now(); p_channel := null; end if;
  return query
  insert into public.notifications (user_id, kind, task_id, series_id, occurrence_date, task_date, title, body, url, fire_at, status, channel, dedupe_key)
  select
    ns.user_id, 'task_reminder', c.task_id, c.series_id, c.occurrence_date, c.task_date, c.title,
    case
      when c.start_time is not null then 'Starts at ' || to_char(c.start_time, 'HH24:MI') ||
        case when c.task_date <> (c.fire_at at time zone ns.time_zone)::date then ', ' || to_char(c.task_date, 'Dy DD Mon') else '' end
      when c.task_date = (c.fire_at at time zone ns.time_zone)::date then 'Due today'
      else 'Due ' || to_char(c.task_date, 'Dy DD Mon')
    end,
    '/progress?task=' || coalesce(c.task_id::text, 's:' || c.series_id || ':' || c.occurrence_date) || '&date=' || c.task_date,
    c.fire_at,
    case
      when not ns.enabled or c.category = any (ns.muted_categories) then 'muted'
      when c.fire_at < p_now - interval '10 minutes' then 'missed'
      else 'pending'
    end,
    -- Claimed by the scheduler for a user with push on and a device to send to: it will push it
    -- (stamped now, in the same statement, so an open app knows to leave it to the push)
    case
      when p_channel = 'push' and ns.push and ns.enabled and not (c.category = any (ns.muted_categories)) and c.fire_at >= p_now - interval '10 minutes'
        and exists (select 1 from public.push_subscriptions ps where ps.user_id = ns.user_id) then 'push'
    end,
    c.dedupe_key
  from public.notification_settings ns
  cross join lateral public.reminder_candidates(ns.user_id, p_now - interval '36 hours', p_now + interval '1 second') c
  where (v_user is null or ns.user_id = v_user)
    and ns.reminders
    and c.fire_at >= c.set_at - interval '1 minute'
    and c.fire_at >= ns.reminders_since - interval '1 minute'
  on conflict (user_id, dedupe_key) do nothing
  returning *;
end;
$$;

-- Reminders coming up for the signed-in user (notification centre, and the app's timer)
create or replace function public.upcoming_reminders(p_hours integer default 24)
returns table (dedupe_key text, fire_at timestamptz, task_id uuid, series_id uuid, occurrence_date date, task_date date, title text, category text, start_time time)
language sql
stable
security definer
set search_path = ''
as $$
  select c.dedupe_key, c.fire_at, c.task_id, c.series_id, c.occurrence_date, c.task_date, c.title, c.category, c.start_time
  from public.reminder_candidates(auth.uid(), now(), now() + make_interval(hours => least(greatest(p_hours, 1), 168))) c
  where auth.uid() is not null
    and exists (select 1 from public.notification_settings ns where ns.user_id = auth.uid() and ns.reminders)
  order by c.fire_at
  limit 50;
$$;

revoke execute on function public.reminder_candidates(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.claim_due_reminders(timestamptz, text) from public, anon;
revoke execute on function public.upcoming_reminders(integer) from public, anon;
revoke execute on function public.task_series_occurs(public.task_series, date) from public, anon;
revoke execute on function public.task_series_rule_match(public.task_series, date) from public, anon;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.notification_settings_check() from public, anon, authenticated;
grant execute on function public.claim_due_reminders(timestamptz, text) to authenticated, service_role;
grant execute on function public.upcoming_reminders(integer) to authenticated;
grant execute on function public.reminder_candidates(uuid, timestamptz, timestamptz) to service_role;
