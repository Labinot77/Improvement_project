-- Superseded by tasks_schedule.sql (calendar_events was folded into tasks and dropped).
-- Calendar: general events, plus optional priority and time on tasks.
-- Existing rows and queries are unaffected (new columns are nullable).

alter table public.tasks
  add column if not exists priority smallint check (priority between 1 and 3), -- 1 high · 2 medium · 3 low
  add column if not exists due_time time;                                      -- optional time of day

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  notes text not null default '' check (char_length(notes) <= 2000),
  date date not null,                  -- start date (first occurrence for repeating events)
  end_date date,                       -- multi-day all-day events only
  all_day boolean not null default true,
  start_time time,
  end_time time,
  recurrence text not null default 'none' check (recurrence in ('none', 'daily', 'weekly', 'monthly')),
  recurrence_until date,               -- last day a repeating event can occur (inclusive)
  exceptions date[] not null default '{}', -- occurrences removed or edited on their own
  created_at timestamptz not null default now(),
  constraint calendar_events_times check (
    (all_day and start_time is null and end_time is null)
    or (not all_day and start_time is not null and (end_time is null or end_time > start_time))
  ),
  constraint calendar_events_end_date check (end_date is null or (all_day and end_date >= date)),
  constraint calendar_events_until check (recurrence_until is null or recurrence_until >= date)
);

create index if not exists calendar_events_user_date on public.calendar_events (user_id, date);

alter table public.calendar_events enable row level security;

drop policy if exists "calendar_events: own rows" on public.calendar_events;
create policy "calendar_events: own rows" on public.calendar_events
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
