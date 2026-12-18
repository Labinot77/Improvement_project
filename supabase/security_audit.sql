-- Audit fixes, 13 Dec 2026. Changes no data.
--
-- 1. `days` (the parent row of every one-off task, with an old `journal` text column) had no row
--    level security: with the public key anyone could read, change or delete other users' rows.
--    Same rule as every other table: own rows only.
-- 2. One `days` row per user and date. The app looked a row up and inserted it when missing, so two
--    saves at the same moment could create a duplicate. (Checked: none exist today.)
-- 3. Policies that called auth.uid() once per row now call it once per query (same rules, faster).
-- 4. Indexes for foreign keys that deletes cascade or check through.

-- 1 + 2
alter table public.days enable row level security;
create policy "days: own rows" on public.days
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
-- An older script made days_user_date non-unique, and "if not exists" would keep it, so rebuild it.
drop index if exists public.days_user_date;
create unique index days_user_date on public.days (user_id, date);

-- 3
alter policy "Users can view own tasks" on public.tasks using (user_id = (select auth.uid()));
alter policy "Users can create tasks" on public.tasks with check (user_id = (select auth.uid()));
alter policy "Users can update tasks" on public.tasks using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users can delete tasks" on public.tasks using (user_id = (select auth.uid()));

alter policy "Users see own sleep entries" on public.sleep_entries using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users see own lessons" on public.lessons using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users see own activities" on public.activities using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter policy "user can select own secret row" on public.user_secrets using (user_id = (select auth.uid()));
alter policy "user can insert own secret row" on public.user_secrets with check (user_id = (select auth.uid()));
alter policy "user can update own secret row" on public.user_secrets using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "user can delete own secret row" on public.user_secrets using (user_id = (select auth.uid()));

alter policy "Users can view their own recipes" on public.recipes using (user_id = (select auth.uid()));
alter policy "Users can insert their own recipes" on public.recipes with check (user_id = (select auth.uid()));
alter policy "Users can update their own recipes" on public.recipes using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users can delete their own recipes" on public.recipes using (user_id = (select auth.uid()));

alter policy "Users can view their own templates" on public.progress_templates using (user_id = (select auth.uid()));
alter policy "Users can insert their own templates" on public.progress_templates with check (user_id = (select auth.uid()));
alter policy "Users can delete their own templates" on public.progress_templates using (user_id = (select auth.uid()));

alter policy "Users can manage their own meal plans" on public.meal_plans using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users can manage entries of their own meal plans" on public.meal_plan_entries
  using (exists (select 1 from public.meal_plans p where p.id = meal_plan_entries.plan_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.meal_plans p where p.id = meal_plan_entries.plan_id and p.user_id = (select auth.uid())));

alter policy "workout_sets: own rows" on public.workout_sets using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "workout_templates: own rows" on public.workout_templates using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 4
create index if not exists notifications_task on public.notifications (task_id) where task_id is not null;
create index if not exists notifications_series on public.notifications (series_id) where series_id is not null;
create index if not exists meal_plan_entries_recipe on public.meal_plan_entries (recipe_id);
create index if not exists trades_workspace_user on public.trades (workspace_id, user_id);
create index if not exists trade_categories_workspace_user on public.trade_categories (workspace_id, user_id);
create index if not exists trade_options_category_workspace on public.trade_options (category_id, workspace_id);
