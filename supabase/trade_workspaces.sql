-- Trading journal: independent workspaces (datasets), e.g. "Main Strategy", "Strategy V2".
--
--   trade_workspaces   one row per workspace: name, description, strategy type, archive
--   trades             each trade belongs to one workspace (numbers #1, #2… count per workspace)
--   trade_categories   each workspace has its own properties (Session, Setup…)
--   trade_options      the options inside them (workspace taken from the category)
--
-- Isolation is enforced by the database, not just by the app:
--   * every child row points at (workspace_id, user_id) of a workspace, so it can't name someone
--     else's workspace;
--   * an option always lives in its category's workspace (composite key);
--   * save_trade only links a trade to options from the trade's own workspace.
--
-- Existing data: every user who already has trades or properties gets one workspace,
-- "Main Strategy", and all their rows are moved into it. Nothing is copied or duplicated.
-- Deleting a workspace deletes its trades and properties (the app asks first; archive is the
-- reversible alternative).

/* -------------------------------- Workspaces -------------------------------- */

create table if not exists public.trade_workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text check (char_length(description) <= 300),
  kind text check (char_length(kind) <= 40),          -- optional strategy type, e.g. "Backtest"
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  constraint trade_workspaces_id_user unique (id, user_id)
);
create unique index if not exists trade_workspaces_name on public.trade_workspaces (user_id, lower(btrim(name)));

alter table public.trade_workspaces enable row level security;
drop policy if exists "trade_workspaces: own rows" on public.trade_workspaces;
create policy "trade_workspaces: own rows" on public.trade_workspaces
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- One starting workspace for everyone who already uses the journal
insert into public.trade_workspaces (user_id, name, description, position)
select u.user_id, 'Main Strategy', null, 0
from (select user_id from public.trades union select user_id from public.trade_categories) u
where not exists (select 1 from public.trade_workspaces w where w.user_id = u.user_id);

/* ------------------------------ Link the data ------------------------------ */

alter table public.trades add column if not exists workspace_id uuid;
alter table public.trade_categories add column if not exists workspace_id uuid;
alter table public.trade_options add column if not exists workspace_id uuid;

update public.trades t set workspace_id = w.id
from public.trade_workspaces w where w.user_id = t.user_id and t.workspace_id is null;
update public.trade_categories c set workspace_id = w.id
from public.trade_workspaces w where w.user_id = c.user_id and c.workspace_id is null;
update public.trade_options o set workspace_id = c.workspace_id
from public.trade_categories c where c.id = o.category_id and o.workspace_id is null;

alter table public.trades alter column workspace_id set not null;
alter table public.trade_categories alter column workspace_id set not null;
alter table public.trade_options alter column workspace_id set not null;

-- A row can only point at a workspace of the same user; deleting the workspace removes its rows
alter table public.trades drop constraint if exists trades_workspace;
alter table public.trades add constraint trades_workspace
  foreign key (workspace_id, user_id) references public.trade_workspaces (id, user_id) on delete cascade;
alter table public.trade_categories drop constraint if exists trade_categories_workspace;
alter table public.trade_categories add constraint trade_categories_workspace
  foreign key (workspace_id, user_id) references public.trade_workspaces (id, user_id) on delete cascade;

-- An option lives in its category's workspace
alter table public.trade_categories drop constraint if exists trade_categories_id_workspace;
alter table public.trade_categories add constraint trade_categories_id_workspace unique (id, workspace_id);
alter table public.trade_options drop constraint if exists trade_options_category_workspace;
alter table public.trade_options add constraint trade_options_category_workspace
  foreign key (category_id, workspace_id) references public.trade_categories (id, workspace_id) on delete cascade;

-- New options take their category's workspace (the app never has to send it)
create or replace function public.trade_options_workspace()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select c.workspace_id into new.workspace_id from public.trade_categories c where c.id = new.category_id;
  return new;
end;
$$;
drop trigger if exists trade_options_workspace on public.trade_options;
create trigger trade_options_workspace before insert or update of category_id on public.trade_options
  for each row execute function public.trade_options_workspace();

-- Deleting a workspace removes its trades (and their links) and its options in one statement.
-- "No action" is checked at the end of the statement, so that works; deleting an option a trade
-- still uses is refused exactly as before.
alter table public.trade_selections drop constraint if exists trade_selections_option_id_fkey;
alter table public.trade_selections add constraint trade_selections_option_id_fkey
  foreign key (option_id) references public.trade_options (id) on delete no action;

-- Names and built-in keys are unique per workspace now, not per user
drop index if exists public.trade_categories_name;
drop index if exists public.trade_categories_key;
create unique index trade_categories_name on public.trade_categories (workspace_id, lower(name));
create unique index trade_categories_key on public.trade_categories (workspace_id, key) where key is not null;
create index if not exists trade_options_workspace on public.trade_options (workspace_id);

drop index if exists public.trades_user_date;
create index if not exists trades_workspace_date on public.trades (workspace_id, date, created_at);

-- A link may only join a trade to an option from the same workspace
drop policy if exists "trade_selections: add own" on public.trade_selections;
create policy "trade_selections: add own" on public.trade_selections
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.trades t join public.trade_options o on o.workspace_id = t.workspace_id
      where t.id = trade_id and o.id = option_id and t.user_id = (select auth.uid())
    )
  );

/* ------------------------------ Trade numbers ------------------------------ */

-- Numbers count per workspace (a new workspace starts at #1). Existing numbers don't change.
alter table public.trades drop constraint if exists trades_user_seq;
alter table public.trades drop constraint if exists trades_workspace_seq;
alter table public.trades add constraint trades_workspace_seq unique (workspace_id, seq) deferrable initially immediate;

create or replace function public.trades_next_seq()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.seq is null then
    perform pg_advisory_xact_lock(hashtext('trades_seq'), hashtext(new.workspace_id::text));
    select coalesce(max(seq), 0) + 1 into new.seq from public.trades where workspace_id = new.workspace_id;
  end if;
  return new;
end;
$$;

/* ------------------------------- Functions -------------------------------- */

-- Save a trade and its options in one transaction. Runs as the caller, so RLS applies.
-- New trades go into p_workspace; an edited trade stays in its workspace.
drop function if exists public.save_trade(uuid, jsonb, uuid[]);
create or replace function public.save_trade(p_id uuid, p_trade jsonb, p_options uuid[], p_workspace uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := p_id;
  v_ws uuid := p_workspace;
  v_opts uuid[] := coalesce(p_options, '{}');
  v_bad text;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;

  if v_id is not null then
    select workspace_id into v_ws from public.trades where id = v_id and user_id = v_uid;
    if v_ws is null then raise exception 'That trade no longer exists' using errcode = 'P0002'; end if;
  elsif not exists (select 1 from public.trade_workspaces where id = v_ws and user_id = v_uid) then
    raise exception 'That workspace no longer exists' using errcode = 'P0002';
  end if;

  -- Every option must be the user's own, from this workspace
  if (select count(*) from public.trade_options where id = any (v_opts) and user_id = v_uid and workspace_id = v_ws)
     <> cardinality(array(select distinct unnest(v_opts))) then
    raise exception 'Some choices belong to another workspace. Reopen the form.' using errcode = '22023';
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
    insert into public.trades (user_id, workspace_id, date, outcome, side, stop_loss, result_r, expected_r, followed_plan, chart_1m, chart_15m, chart_4h, notes)
    values (
      v_uid,
      v_ws,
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
    delete from public.trade_selections where trade_id = v_id and not (option_id = any (v_opts));
  end if;

  insert into public.trade_selections (trade_id, option_id, user_id)
  select v_id, o, v_uid from unnest(v_opts) as o
  on conflict do nothing;

  return v_id;
end;
$$;

-- Number one workspace's trades again in date order (#1 = oldest). Only runs when the user asks.
drop function if exists public.renumber_trades();
create or replace function public.renumber_trades(p_workspace uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  set constraints public.trades_workspace_seq deferred;
  update public.trades t
  set seq = r.rn
  from (
    select id, row_number() over (order by date, created_at, id) as rn
    from public.trades where user_id = auth.uid() and workspace_id = p_workspace
  ) r
  where r.id = t.id and t.seq <> r.rn;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Create a workspace. With p_copy_from, its properties (categories and options, not archived ones,
-- never trades) are copied from that workspace; otherwise the app seeds the default set on first visit.
create or replace function public.create_trade_workspace(p_name text, p_description text, p_kind text, p_copy_from uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_pos integer;
  v_old uuid[];
  v_new uuid[];
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  if p_copy_from is not null and not exists (select 1 from public.trade_workspaces where id = p_copy_from and user_id = v_uid) then
    raise exception 'That workspace no longer exists' using errcode = 'P0002';
  end if;

  select coalesce(max(position), -1) + 1 into v_pos from public.trade_workspaces where user_id = v_uid;
  insert into public.trade_workspaces (user_id, name, description, kind, position)
  values (v_uid, btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), nullif(btrim(coalesce(p_kind, '')), ''), v_pos)
  returning id into v_id;

  if p_copy_from is not null then
    -- old category id → new category id, so options can follow their category
    select coalesce(array_agg(c.id), '{}'), coalesce(array_agg(gen_random_uuid()), '{}') into v_old, v_new
    from public.trade_categories c
    where c.workspace_id = p_copy_from and c.user_id = v_uid and c.archived_at is null;
    insert into public.trade_categories (id, user_id, workspace_id, key, name, multi, section, outcome_only, position)
    select m.new_id, v_uid, v_id, c.key, c.name, c.multi, c.section, c.outcome_only, c.position
    from unnest(v_old, v_new) as m (old_id, new_id) join public.trade_categories c on c.id = m.old_id;
    insert into public.trade_options (user_id, category_id, value, color, position)
    select v_uid, m.new_id, o.value, o.color, o.position
    from unnest(v_old, v_new) as m (old_id, new_id) join public.trade_options o on o.category_id = m.old_id
    where o.archived_at is null;
  end if;

  return v_id;
end;
$$;

-- Trade count per workspace (the switcher shows it)
create or replace function public.trade_workspace_counts()
returns table (workspace_id uuid, trades bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select t.workspace_id, count(*) from public.trades t where t.user_id = auth.uid() group by t.workspace_id;
$$;

revoke execute on function public.save_trade(uuid, jsonb, uuid[], uuid) from public, anon;
revoke execute on function public.renumber_trades(uuid) from public, anon;
revoke execute on function public.create_trade_workspace(text, text, text, uuid) from public, anon;
revoke execute on function public.trade_workspace_counts() from public, anon;
revoke execute on function public.trade_options_workspace() from public, anon, authenticated;
grant execute on function public.save_trade(uuid, jsonb, uuid[], uuid) to authenticated;
grant execute on function public.renumber_trades(uuid) to authenticated;
grant execute on function public.create_trade_workspace(text, text, text, uuid) to authenticated;
grant execute on function public.trade_workspace_counts() to authenticated;
