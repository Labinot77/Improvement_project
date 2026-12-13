-- Exercise library (13 Dec 2026): the user's own exercises, linked from workouts and templates.
-- Owner chose "start fresh": the old gym test sessions, their sets and the test template are removed
-- (Martial Arts and other non-gym sessions stay). Applied with Supabase apply_migration.

-- 1. Clear the gym test data
delete from public.activities where type = 'Gym';
delete from public.workout_templates;

-- 2. Exercises: one row per exercise the user created
create table public.exercises (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 60),
  muscle       text check (char_length(btrim(muscle)) between 1 and 30),
  measure      text not null default 'weight_reps' check (measure in ('weight_reps', 'reps', 'time', 'distance_time')),
  equipment    text check (char_length(btrim(equipment)) between 1 and 40),
  notes        text not null default '' check (char_length(notes) <= 2000),
  status       text not null default 'active' check (status in ('active', 'trying', 'archived')),
  trying_since date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id)
);
create unique index exercises_user_name_key on public.exercises (user_id, lower(btrim(name)));

-- 3. Exercises in a session (order, per-session note, "how it felt" for exercises being tried)
create table public.workout_exercises (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_id uuid not null references public.activities (id) on delete cascade,
  exercise_id uuid not null,
  position    integer not null default 0,
  note        text not null default '' check (char_length(note) <= 500),
  feel        smallint check (feel between 1 and 5),
  created_at  timestamptz not null default now(),
  -- no action: an exercise used in a workout can be archived, not deleted
  foreign key (exercise_id, user_id) references public.exercises (id, user_id)
);
create index workout_exercises_activity_idx on public.workout_exercises (activity_id);
create index workout_exercises_exercise_idx on public.workout_exercises (exercise_id);
create index workout_exercises_user_idx on public.workout_exercises (user_id);

-- 4. Sets belong to an exercise in a session; what's filled depends on the exercise's measure
drop table public.workout_sets;
create table public.workout_sets (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_exercise_id uuid not null references public.workout_exercises (id) on delete cascade,
  set_index           integer not null,
  reps                integer check (reps between 1 and 1000),
  weight_kg           numeric not null default 0 check (weight_kg >= 0 and weight_kg <= 2000),
  duration_secs       integer check (duration_secs between 1 and 86400),
  distance_m          numeric check (distance_m >= 0 and distance_m <= 1000000),
  created_at          timestamptz not null default now(),
  check (reps is not null or duration_secs is not null or distance_m is not null)
);
create index workout_sets_exercise_idx on public.workout_sets (workout_exercise_id);
create index workout_sets_user_idx on public.workout_sets (user_id);

-- 5. Templates link exercises instead of storing names
alter table public.workout_templates drop column exercises;
create unique index if not exists workout_templates_id_user_key on public.workout_templates (id, user_id);

create table public.template_exercises (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id uuid not null references public.workout_templates (id) on delete cascade,
  exercise_id uuid not null,
  position    integer not null default 0,
  sets        smallint not null default 3 check (sets between 1 and 20),
  reps        smallint check (reps between 1 and 1000),
  secs        integer check (secs between 1 and 86400),
  foreign key (exercise_id, user_id) references public.exercises (id, user_id)
);
create index template_exercises_template_idx on public.template_exercises (template_id);
create index template_exercises_exercise_idx on public.template_exercises (exercise_id);
create index template_exercises_user_idx on public.template_exercises (user_id);

-- Which template a session was started from (drives "Up next")
alter table public.activities add column template_id uuid references public.workout_templates (id) on delete set null;
create index activities_template_idx on public.activities (template_id);

-- 6. Row level security
alter table public.exercises enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sets enable row level security;
alter table public.template_exercises enable row level security;

create policy "exercises: own rows" on public.exercises
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "workout_exercises: own rows" on public.workout_exercises
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "workout_sets: own rows" on public.workout_sets
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "template_exercises: own rows" on public.template_exercises
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "workout_templates: own rows" on public.workout_templates
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 7. Save a session with its exercises and sets in one transaction.
-- p_session: { date, type, duration_mins, intensity, notes, workout_name, distance_km, template_id }
-- p_exercises: [{ exercise_id, note, feel, sets: [{ reps, weight_kg, duration_secs, distance_m }] }]
create or replace function public.save_workout(p_id uuid, p_session jsonb, p_exercises jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := p_id;
  v_ex jsonb;
  v_pos bigint;
  v_we uuid;
begin
  if v_user is null then raise exception 'Not signed in'; end if;

  if v_id is null then
    insert into public.activities (user_id, date, type, duration_mins, intensity, notes, workout_name, distance_km, template_id)
    values (
      v_user,
      (p_session->>'date')::date,
      coalesce(p_session->>'type', 'Gym'),
      (p_session->>'duration_mins')::int,
      (p_session->>'intensity')::int,
      coalesce(p_session->>'notes', ''),
      nullif(p_session->>'workout_name', ''),
      (p_session->>'distance_km')::numeric,
      (p_session->>'template_id')::uuid
    )
    returning id into v_id;
  else
    update public.activities set
      date = (p_session->>'date')::date,
      type = coalesce(p_session->>'type', 'Gym'),
      duration_mins = (p_session->>'duration_mins')::int,
      intensity = (p_session->>'intensity')::int,
      notes = coalesce(p_session->>'notes', ''),
      workout_name = nullif(p_session->>'workout_name', ''),
      distance_km = (p_session->>'distance_km')::numeric,
      template_id = (p_session->>'template_id')::uuid
    where id = v_id and user_id = v_user;
    if not found then raise exception 'That workout no longer exists'; end if;
    delete from public.workout_exercises where activity_id = v_id and user_id = v_user;
  end if;

  for v_ex, v_pos in select e, o from jsonb_array_elements(coalesce(p_exercises, '[]'::jsonb)) with ordinality as t(e, o) loop
    insert into public.workout_exercises (user_id, activity_id, exercise_id, position, note, feel)
    values (v_user, v_id, (v_ex->>'exercise_id')::uuid, v_pos - 1, coalesce(v_ex->>'note', ''), (v_ex->>'feel')::smallint)
    returning id into v_we;

    insert into public.workout_sets (user_id, workout_exercise_id, set_index, reps, weight_kg, duration_secs, distance_m)
    select v_user, v_we, s.o - 1,
      (s.e->>'reps')::int,
      coalesce((s.e->>'weight_kg')::numeric, 0),
      (s.e->>'duration_secs')::int,
      (s.e->>'distance_m')::numeric
    from jsonb_array_elements(coalesce(v_ex->'sets', '[]'::jsonb)) with ordinality as s(e, o);
  end loop;

  return v_id;
end;
$$;

-- 8. Save a template with its exercises in one transaction.
-- p_exercises: [{ exercise_id, sets, reps, secs }]
create or replace function public.save_workout_template(p_id uuid, p_name text, p_exercises jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := p_id;
begin
  if v_user is null then raise exception 'Not signed in'; end if;
  if v_id is null then
    insert into public.workout_templates (user_id, name, position)
    values (v_user, p_name, (select count(*) from public.workout_templates where user_id = v_user))
    returning id into v_id;
  else
    update public.workout_templates set name = p_name where id = v_id and user_id = v_user;
    if not found then raise exception 'That template no longer exists'; end if;
    delete from public.template_exercises where template_id = v_id and user_id = v_user;
  end if;

  insert into public.template_exercises (user_id, template_id, exercise_id, position, sets, reps, secs)
  select v_user, v_id, (e->>'exercise_id')::uuid, o - 1,
    coalesce((e->>'sets')::smallint, 3), (e->>'reps')::smallint, (e->>'secs')::int
  from jsonb_array_elements(coalesce(p_exercises, '[]'::jsonb)) with ordinality as t(e, o);

  return v_id;
end;
$$;
