-- Trading journal: configurable categories, stable trade numbers.
--
--   trade_categories  the user's dropdown properties (Session, Confluences… or their own new ones)
--   trade_options     the choices inside a category (now with colour, archive and a category link)
--   trade_selections  which options a trade has (trade ↔ option, many-to-many)
--   trades.seq        stable trade number (#1, #2…) per user
--
-- Renaming an option relabels every trade that uses it (trades point at the option, not its text).
-- Removing an option that trades use archives it: it leaves the form but stays on those trades.
-- Only an option (or category) that no trade uses can be deleted outright; the database enforces it.
--
-- The old text columns on trades (session, daily_bias, entry_type, target, setup, confluences,
-- loss_reason) are copied into trade_selections and no longer read or written by the app.
-- They are kept as a backup for now and can be dropped once the new setup has been checked.

/* ------------------------------- Categories ------------------------------- */

create table if not exists public.trade_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Built-in categories keep a key (used for small conveniences like prefilling the session); custom ones have none
  key text check (key in ('session', 'daily_bias', 'entry_type', 'target', 'setup', 'confluence', 'loss_reason')),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  multi boolean not null default false,                                     -- several options per trade
  section text not null default 'analysis' check (section in ('info', 'exec', 'analysis')), -- where it sits in the form
  outcome_only text check (outcome_only in ('win', 'loss', 'be')),          -- e.g. loss reason: losses only
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists trade_categories_name on public.trade_categories (user_id, lower(name));
create unique index if not exists trade_categories_key on public.trade_categories (user_id, key) where key is not null;

alter table public.trade_categories enable row level security;
drop policy if exists "trade_categories: own rows" on public.trade_categories;
create policy "trade_categories: own rows" on public.trade_categories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Built-in categories for everyone who already uses the journal
insert into public.trade_categories (user_id, key, name, multi, section, outcome_only, position)
select u.user_id, b.key, b.name, b.multi, b.section, b.outcome_only, b.position
from (select user_id from public.trade_options union select user_id from public.trades) u
cross join (values
  ('session', 'Session', false, 'info', null, 0),
  ('daily_bias', 'Daily bias', false, 'info', null, 1),
  ('entry_type', 'EP / EEP', false, 'exec', null, 2),
  ('target', 'Targeted structure', false, 'exec', null, 3),
  ('setup', 'Direction', false, 'analysis', null, 4),
  ('confluence', 'Confluences', true, 'analysis', null, 5),
  ('loss_reason', 'Loss reason', false, 'analysis', 'loss', 6)
) as b (key, name, multi, section, outcome_only, position)
on conflict do nothing;

/* --------------------------------- Options -------------------------------- */

alter table public.trade_options
  add column if not exists category_id uuid references public.trade_categories (id) on delete cascade,
  add column if not exists color text check (color ~ '^[a-z]{3,12}$'),
  add column if not exists archived_at timestamptz;

update public.trade_options o
set category_id = c.id
from public.trade_categories c
where c.user_id = o.user_id and c.key = o.field and o.category_id is null;

-- Values used on trades but no longer in the lists come back as archived options, so nothing is lost
with used as (
  select user_id, 'session' as field, session as value from public.trades where session is not null
  union select user_id, 'daily_bias', daily_bias from public.trades where daily_bias is not null
  union select user_id, 'entry_type', entry_type from public.trades where entry_type is not null
  union select user_id, 'target', target from public.trades where target is not null
  union select user_id, 'setup', setup from public.trades where setup is not null
  union select user_id, 'loss_reason', loss_reason from public.trades where loss_reason is not null
  union select user_id, 'confluence', unnest(confluences) from public.trades
), missing as (
  select distinct on (u.user_id, u.field, lower(left(btrim(u.value), 60))) u.user_id, u.field, left(btrim(u.value), 60) as value
  from used u
  where btrim(u.value) <> ''
    and not exists (
      select 1 from public.trade_options o
      where o.user_id = u.user_id and o.field = u.field and lower(o.value) = lower(left(btrim(u.value), 60))
    )
)
insert into public.trade_options (user_id, field, value, position, category_id, archived_at)
select m.user_id, m.field, m.value, 1000 + row_number() over (partition by m.user_id, m.field order by m.value), c.id, now()
from missing m
join public.trade_categories c on c.user_id = m.user_id and c.key = m.field;

alter table public.trade_options alter column category_id set not null;
drop index if exists public.trade_options_unique;
create unique index if not exists trade_options_unique on public.trade_options (category_id, lower(value));
create index if not exists trade_options_user on public.trade_options (user_id);

/* ------------------------------- Selections ------------------------------- */

create table if not exists public.trade_selections (
  trade_id uuid not null references public.trades (id) on delete cascade,
  option_id uuid not null references public.trade_options (id) on delete restrict, -- used options can't be deleted
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (trade_id, option_id)
);
create index if not exists trade_selections_option on public.trade_selections (option_id);
create index if not exists trade_selections_user on public.trade_selections (user_id);

alter table public.trade_selections enable row level security;
drop policy if exists "trade_selections: read own" on public.trade_selections;
drop policy if exists "trade_selections: add own" on public.trade_selections;
drop policy if exists "trade_selections: remove own" on public.trade_selections;
create policy "trade_selections: read own" on public.trade_selections
  for select to authenticated using (user_id = (select auth.uid()));
-- A link may only join the user's own trade to the user's own option
create policy "trade_selections: add own" on public.trade_selections
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.trades t where t.id = trade_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.trade_options o where o.id = option_id and o.user_id = (select auth.uid()))
  );
create policy "trade_selections: remove own" on public.trade_selections
  for delete to authenticated using (user_id = (select auth.uid()));

-- Copy every trade's current values into links
with vals as (
  select id, user_id, 'session' as field, session as value from public.trades where session is not null
  union all select id, user_id, 'daily_bias', daily_bias from public.trades where daily_bias is not null
  union all select id, user_id, 'entry_type', entry_type from public.trades where entry_type is not null
  union all select id, user_id, 'target', target from public.trades where target is not null
  union all select id, user_id, 'setup', setup from public.trades where setup is not null
  union all select id, user_id, 'loss_reason', loss_reason from public.trades where loss_reason is not null
  union all select id, user_id, 'confluence', unnest(confluences) from public.trades
)
insert into public.trade_selections (trade_id, option_id, user_id)
select v.id, o.id, v.user_id
from vals v
join public.trade_options o on o.user_id = v.user_id and o.field = v.field and lower(o.value) = lower(left(btrim(v.value), 60))
where btrim(v.value) <> ''
on conflict do nothing;

-- The category now says which list an option belongs to
alter table public.trade_options drop column if exists field;

comment on column public.trades.session is 'Legacy (before trade_selections). Not used by the app; safe to drop after checking.';
comment on column public.trades.daily_bias is 'Legacy (before trade_selections). Not used by the app; safe to drop after checking.';
comment on column public.trades.entry_type is 'Legacy (before trade_selections). Not used by the app; safe to drop after checking.';
comment on column public.trades.target is 'Legacy (before trade_selections). Not used by the app; safe to drop after checking.';
comment on column public.trades.setup is 'Legacy (before trade_selections). Not used by the app; safe to drop after checking.';
comment on column public.trades.confluences is 'Legacy (before trade_selections). Not used by the app; safe to drop after checking.';
comment on column public.trades.loss_reason is 'Legacy (before trade_selections). Not used by the app; safe to drop after checking.';

/* ------------------------------ Trade numbers ------------------------------ */

alter table public.trades add column if not exists seq integer;

-- Existing trades are numbered in the order they were taken
update public.trades t
set seq = n.rn
from (select id, row_number() over (partition by user_id order by date, created_at, id) as rn from public.trades) n
where n.id = t.id and t.seq is null;

alter table public.trades alter column seq set not null;
alter table public.trades drop constraint if exists trades_user_seq;
alter table public.trades add constraint trades_user_seq unique (user_id, seq) deferrable initially immediate;

-- A new trade takes the next number. Numbers never shift when trades are edited or deleted.
create or replace function public.trades_next_seq()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.seq is null then
    perform pg_advisory_xact_lock(hashtext('trades_seq'), hashtext(new.user_id::text));
    select coalesce(max(seq), 0) + 1 into new.seq from public.trades where user_id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trades_next_seq on public.trades;
create trigger trades_next_seq before insert on public.trades
  for each row execute function public.trades_next_seq();

/* ------------------------------- Functions -------------------------------- */

-- Save a trade and its options in one transaction. Runs as the caller, so RLS applies.
create or replace function public.save_trade(p_id uuid, p_trade jsonb, p_options uuid[])
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := p_id;
  v_opts uuid[] := coalesce(p_options, '{}');
  v_bad text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;

  -- Every option must be the user's own
  if (select count(*) from public.trade_options where id = any (v_opts) and user_id = v_uid) <> cardinality(array(select distinct unnest(v_opts))) then
    raise exception 'Unknown option' using errcode = '22023';
  end if;

  -- Single-choice categories take one option at most
  select c.name into v_bad
  from public.trade_options o join public.trade_categories c on c.id = o.category_id
  where o.id = any (v_opts) and not c.multi
  group by c.id, c.name having count(*) > 1 limit 1;
  if v_bad is not null then raise exception '% takes one choice', v_bad using errcode = '22023'; end if;

  -- Archived options can stay on a trade that already has them, but can't be newly picked
  select o.value into v_bad
  from public.trade_options o
  where o.id = any (v_opts) and o.archived_at is not null
    and (v_id is null or not exists (select 1 from public.trade_selections s where s.trade_id = v_id and s.option_id = o.id))
  limit 1;
  if v_bad is not null then raise exception '"%" is archived', v_bad using errcode = '22023'; end if;

  if v_id is null then
    insert into public.trades (user_id, date, outcome, side, stop_loss, result_r, expected_r, followed_plan, chart_1m, chart_15m, chart_4h, notes)
    values (
      v_uid,
      (p_trade ->> 'date')::date,
      p_trade ->> 'outcome',
      p_trade ->> 'side',
      (p_trade ->> 'stop_loss')::numeric,
      (p_trade ->> 'result_r')::numeric,
      (p_trade ->> 'expected_r')::numeric,
      (p_trade ->> 'followed_plan')::boolean,
      p_trade ->> 'chart_1m',
      p_trade ->> 'chart_15m',
      p_trade ->> 'chart_4h',
      coalesce(p_trade ->> 'notes', '')
    )
    returning id into v_id;
  else
    update public.trades set
      date = (p_trade ->> 'date')::date,
      outcome = p_trade ->> 'outcome',
      side = p_trade ->> 'side',
      stop_loss = (p_trade ->> 'stop_loss')::numeric,
      result_r = (p_trade ->> 'result_r')::numeric,
      expected_r = (p_trade ->> 'expected_r')::numeric,
      followed_plan = (p_trade ->> 'followed_plan')::boolean,
      chart_1m = p_trade ->> 'chart_1m',
      chart_15m = p_trade ->> 'chart_15m',
      chart_4h = p_trade ->> 'chart_4h',
      notes = coalesce(p_trade ->> 'notes', ''),
      updated_at = now()
    where id = v_id and user_id = v_uid;
    if not found then raise exception 'That trade no longer exists' using errcode = 'P0002'; end if;
    delete from public.trade_selections where trade_id = v_id and not (option_id = any (v_opts));
  end if;

  insert into public.trade_selections (trade_id, option_id, user_id)
  select v_id, o, v_uid from unnest(v_opts) as o
  on conflict do nothing;

  return v_id;
end;
$$;

-- Number the user's trades again in date order (#1 = oldest). Only runs when the user asks.
create or replace function public.renumber_trades()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  set constraints public.trades_user_seq deferred;
  update public.trades t
  set seq = r.rn
  from (select id, row_number() over (order by date, created_at, id) as rn from public.trades where user_id = auth.uid()) r
  where r.id = t.id and t.user_id = auth.uid() and t.seq <> r.rn;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- How many trades use each option (to choose between delete and archive)
create or replace function public.trade_option_usage()
returns table (option_id uuid, trades bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.option_id, count(*) from public.trade_selections s where s.user_id = auth.uid() group by s.option_id;
$$;

revoke execute on function public.save_trade(uuid, jsonb, uuid[]) from public, anon;
revoke execute on function public.renumber_trades() from public, anon;
revoke execute on function public.trade_option_usage() from public, anon;
revoke execute on function public.trades_next_seq() from public, anon, authenticated;
grant execute on function public.save_trade(uuid, jsonb, uuid[]) to authenticated;
grant execute on function public.renumber_trades() to authenticated;
grant execute on function public.trade_option_usage() to authenticated;
