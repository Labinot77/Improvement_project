-- Birthdays & special occasions: dates to remember, not tasks.
-- One row per occasion; yearly ones show every year without copies.
-- year is optional (e.g. a birthday whose year you don't know: no age shown).
-- Feb 29 occasions show on Feb 28 in non-leap years (handled in the app).

create table if not exists public.occasions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  kind text not null default 'birthday' check (kind in ('birthday', 'anniversary', 'holiday', 'other')),
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  year smallint check (year between 1900 and 2200),
  yearly boolean not null default true,
  created_at timestamptz not null default now(),
  -- a real calendar day (Feb 29 allowed), and one-off occasions need a year
  constraint occasions_valid_day check (
    day <= case when month = 2 then 29 when month in (4, 6, 9, 11) then 30 else 31 end
  ),
  constraint occasions_one_off_year check (yearly or year is not null)
);

create index if not exists occasions_user_month_day on public.occasions (user_id, month, day);

alter table public.occasions enable row level security;

drop policy if exists "occasions: own rows" on public.occasions;
create policy "occasions: own rows" on public.occasions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
