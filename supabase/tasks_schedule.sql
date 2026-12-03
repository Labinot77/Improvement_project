-- Tasks become the calendar's only scheduled items (calendar_events is retired).
--   all_day     true when a task has no start AND end time (the default, and every older task)
--   start_time  / end_time   both set for timed tasks (end after start, or on a later end_date)
--   end_date    for tasks that run over several days (null = same day as the task's date)
-- The task's start date stays where it was: its day row (days.date via tasks.day_id).

alter table public.tasks
  add column if not exists all_day boolean not null default true,
  add column if not exists start_time time,
  add column if not exists end_time time,
  add column if not exists end_date date;

-- Times are both-or-neither, and only on timed tasks
alter table public.tasks drop constraint if exists tasks_schedule;
alter table public.tasks add constraint tasks_schedule check (
  (all_day and start_time is null and end_time is null)
  or (not all_day and start_time is not null and end_time is not null)
);
-- Same-day timed tasks must end after they start (multi-day ones are checked in the app)
alter table public.tasks drop constraint if exists tasks_time_order;
alter table public.tasks add constraint tasks_time_order check (all_day or end_date is not null or end_time > start_time);

-- Carry the calendar's events over as tasks (same date, times and notes), then retire the table
insert into public.days (user_id, date)
select distinct e.user_id, e.date
from public.calendar_events e
where not exists (select 1 from public.days d where d.user_id = e.user_id and d.date = e.date);

insert into public.tasks (user_id, day_id, title, description, category, completed, all_day, start_time, end_time, end_date)
select
  e.user_id, -- tasks.user_id defaults to auth.uid(), which is empty inside a migration
  (select d.id from public.days d where d.user_id = e.user_id and d.date = e.date order by d.created_at limit 1),
  e.title,
  coalesce(e.notes, ''),
  'Personal',
  false,
  e.all_day or e.start_time is null or e.end_time is null,
  case when e.all_day or e.end_time is null then null else e.start_time end,
  case when e.all_day or e.start_time is null then null else e.end_time end,
  e.end_date
from public.calendar_events e;

drop table if exists public.calendar_events;

-- The single "time" from the previous version had no end, so those tasks are all-day now
alter table public.tasks drop column if exists due_time;
