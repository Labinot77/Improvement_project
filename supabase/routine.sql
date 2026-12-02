-- Weekly routine (non-negotiables) on the To-dos page. Additive only.
-- routine_items: a non-negotiable on one weekday (0 = Monday … 6 = Sunday); it repeats every week.
-- routine_checks: one row per item per date it was done.

create table if not exists public.routine_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  weekday    smallint not null check (weekday between 0 and 6),
  title      text not null check (char_length(title) between 1 and 120),
  position   integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists routine_items_user_idx on public.routine_items (user_id, weekday, position);

create table if not exists public.routine_checks (
  item_id    uuid not null references public.routine_items (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date       date not null,
  created_at timestamptz not null default now(),
  primary key (item_id, date)
);
create index if not exists routine_checks_user_date_idx on public.routine_checks (user_id, date);

alter table public.routine_items enable row level security;
alter table public.routine_checks enable row level security;

create policy "routine_items: own rows" on public.routine_items
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "routine_checks: own rows" on public.routine_checks
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
