-- Trading journal: one row per trade, plus each user's own dropdown options.
-- Statistics (win rate, net R, streaks…) are always calculated from the trades, never stored.

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  session text check (char_length(session) <= 60),
  daily_bias text check (char_length(daily_bias) <= 60),
  outcome text not null check (outcome in ('win', 'loss', 'be')),
  entry_type text check (char_length(entry_type) <= 60),          -- EP / EEP
  side text check (side in ('long', 'short')),                     -- L / S
  stop_loss numeric(10, 2) check (stop_loss >= 0),                 -- pips
  result_r numeric(8, 2) not null check (result_r between -100 and 1000),
  expected_r numeric(8, 2) check (expected_r between 0 and 1000),
  target text check (char_length(target) <= 120),                  -- targeted structure
  setup text check (char_length(setup) <= 60),                     -- continuation / reversal
  confluences text[] not null default '{}' check (cardinality(confluences) <= 20),
  loss_reason text check (char_length(loss_reason) <= 120),
  followed_plan boolean,
  chart_1m text check (chart_1m ~* '^https?://' and char_length(chart_1m) <= 500),
  chart_15m text check (chart_15m ~* '^https?://' and char_length(chart_15m) <= 500),
  chart_4h text check (chart_4h ~* '^https?://' and char_length(chart_4h) <= 500),
  notes text not null default '' check (char_length(notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A win makes money, a loss loses it; break-even can be 0 or a scratch either side
  constraint trades_outcome_matches_result check (
    (outcome = 'win' and result_r > 0) or (outcome = 'loss' and result_r < 0) or outcome = 'be'
  )
);

-- Period queries and chronological order (streaks)
create index if not exists trades_user_date on public.trades (user_id, date, created_at);

alter table public.trades enable row level security;
drop policy if exists "trades: own rows" on public.trades;
create policy "trades: own rows" on public.trades
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Dropdown options per field, editable by the user (seeded with sensible defaults on first visit)
create table if not exists public.trade_options (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  field text not null check (field in ('session', 'daily_bias', 'entry_type', 'target', 'setup', 'confluence', 'loss_reason')),
  value text not null check (char_length(value) between 1 and 60),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists trade_options_unique on public.trade_options (user_id, field, lower(value));

alter table public.trade_options enable row level security;
drop policy if exists "trade_options: own rows" on public.trade_options;
create policy "trade_options: own rows" on public.trade_options
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
