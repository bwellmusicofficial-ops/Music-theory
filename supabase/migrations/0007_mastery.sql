-- =============================================================================
-- 0007_mastery.sql : the learner's mastery checkpoint in the account (docs/mastery-and-retention.md 8)
--
-- Run it in the SQL Editor after 0001 to 0006, as `postgres`. Safe to run twice (IF NOT EXISTS,
-- CREATE OR REPLACE, DROP ... IF EXISTS, grants re-stated). Additive: no existing table or column changes
-- shape. One existing function is replaced: export_my_data() gains a `mastery_checkpoint` section.
--
-- Until this is applied the app keeps checkpoints on the device only: 'checkpoint' is in
-- PENDING_DB_SYNC_KINDS in src/sync/wire.ts. After applying it, move 'checkpoint' to DB_SYNC_KINDS.
--
-- Design: ONE ROW PER LEARNER (public.mastery_checkpoints), not the two tables sketched in 8.4.
--   A checkpoint is one fold of the learner's answers as of one time (`settled_through`). Kept as one row it is
--   written and read whole, in one statement: nobody can see half of one checkpoint and half of another, every
--   skill shares one settled point, the "keep the later checkpoint" rule applies to the whole thing at once, the
--   row cap is the primary key, and a sync is one write instead of up to 400. The skills are a JSON object keyed
--   by skill id, checked field by field by private.checkpoint_skills_ok (no other keys, ranges, at most 1000
--   skills and 256 KiB). Totals are ordinary columns so the "never goes down" rules are plain SQL.
--
-- Writes: only through public.save_my_checkpoint(cp, base_revision), granted to `authenticated`. It writes the
-- caller's row only (auth.uid()), checks every field, and refuses a stale guest merge (base_revision). The
-- learner has SELECT on their own row (RLS) and no INSERT, UPDATE or DELETE privilege at all.
--
-- Rules in the database, whoever writes (trigger private.mastery_checkpoints_guard):
--   * the row with the later settled_through is kept; an older one sent by a slow device does not replace it;
--   * never lowered, whichever side is kept: xp, best_streak_days, goal_weeks_met (greatest); badges (union);
--     placement_at (earliest); each skill's masteredAt (earliest); a skill is never dropped;
--   * weekly_goal_days is the learner's choice: the incoming value is always taken;
--   * a write that changes nothing is skipped and not counted;
--   * caps: 60 changed writes an hour and 400 a day (53400), 1000 skills, 256 KiB of skills, 200 badges,
--     a 320 KiB request (54000). Numbers are in the private.cap_checkpoint_* functions.
-- Deleting the account deletes the row (foreign key cascade). export_my_data() returns it.
-- =============================================================================

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_roles
    where rolname = current_user and (rolsuper or rolbypassrls)
  ) then
    raise exception '0007_mastery must run as a role with BYPASSRLS or SUPERUSER (postgres in Supabase)';
  end if;
  if pg_catalog.to_regprocedure('private.bump_write_counter(uuid,text,integer,interval,integer)') is null then
    raise exception 'Run 0005_security_hardening.sql first (private.bump_write_counter is missing)';
  end if;
end
$$;

-- -----------------------------------------------------------------------------
-- Limits
-- -----------------------------------------------------------------------------
create or replace function private.cap_checkpoint_skills() returns integer language sql immutable set search_path = '' as $$ select 1000 $$;
create or replace function private.cap_checkpoint_skills_bytes() returns integer language sql immutable set search_path = '' as $$ select 262144 $$;
create or replace function private.cap_checkpoint_badges() returns integer language sql immutable set search_path = '' as $$ select 200 $$;
create or replace function private.cap_checkpoint_payload_bytes() returns integer language sql immutable set search_path = '' as $$ select 327680 $$;
create or replace function private.cap_checkpoint_writes_per_hour() returns integer language sql immutable set search_path = '' as $$ select 60 $$;
create or replace function private.cap_checkpoint_writes_per_day() returns integer language sql immutable set search_path = '' as $$ select 400 $$;

-- -----------------------------------------------------------------------------
-- Checks (pure: they read no table). SECURITY DEFINER so that the cap constants they call need no grant.
-- -----------------------------------------------------------------------------

-- An integer-valued JSON number in [lo, hi].
create or replace function private.json_int_ok(v jsonb, lo numeric, hi numeric) returns boolean
  language sql immutable security definer set search_path = ''
  as $$
    select v is not null and pg_catalog.jsonb_typeof(v) = 'number'
       and v::numeric = pg_catalog.trunc(v::numeric) and v::numeric between lo and hi
  $$;

-- The skills of a checkpoint: { "<skill id>": SkillState, ... } exactly as src/mastery/types.ts has it.
create or replace function private.checkpoint_skills_ok(s jsonb) returns boolean
  language plpgsql immutable security definer set search_path = ''
  as $$
declare
  k text;
  v jsonb;
  n integer := 0;
  keys constant text[] := array['skill', 'halfLifeDays', 'accuracy', 'lastAt', 'sessions', 'lapses', 'masteredAt', 'source'];
  max_ms constant numeric := 4102444800000;  -- 2100-01-01
begin
  if s is null or pg_catalog.jsonb_typeof(s) <> 'object' then
    return false;
  end if;
  if pg_catalog.octet_length(s::text) > private.cap_checkpoint_skills_bytes() then
    return false;
  end if;
  for k, v in select e.key, e.value from pg_catalog.jsonb_each(s) e loop
    n := n + 1;
    if n > private.cap_checkpoint_skills() then return false; end if;
    if k !~ '^[a-z0-9-]+(\.[a-z0-9-]+){1,3}$' or pg_catalog.char_length(k) > 100 then return false; end if;
    if pg_catalog.jsonb_typeof(v) <> 'object' or not (v ?& keys) or (v - keys) <> '{}'::jsonb then return false; end if;
    if pg_catalog.jsonb_typeof(v -> 'skill') <> 'string' or (v ->> 'skill') <> k then return false; end if;
    if pg_catalog.jsonb_typeof(v -> 'halfLifeDays') <> 'number' or (v -> 'halfLifeDays')::numeric not between 0.25 and 365 then return false; end if;
    if pg_catalog.jsonb_typeof(v -> 'accuracy') <> 'number' or (v -> 'accuracy')::numeric not between 0 and 1 then return false; end if;
    if not private.json_int_ok(v -> 'lastAt', 0, max_ms) then return false; end if;
    if not private.json_int_ok(v -> 'sessions', 0, 1000000) then return false; end if;
    if not private.json_int_ok(v -> 'lapses', 0, 1000000) then return false; end if;
    if pg_catalog.jsonb_typeof(v -> 'masteredAt') <> 'null' and not private.json_int_ok(v -> 'masteredAt', 0, max_ms) then return false; end if;
    if pg_catalog.jsonb_typeof(v -> 'source') <> 'string' or (v ->> 'source') not in ('practice', 'placement') then return false; end if;
  end loop;
  return true;
end
$$;

-- Badge ids: `first-steps`, `mastered-10`, `unit:start/pulse` (grade/unit), `grade:start` (src/mastery/motivation.ts).
create or replace function private.checkpoint_badges_ok(b text[]) returns boolean
  language sql immutable security definer set search_path = ''
  as $$
    select b is not null
      and pg_catalog.cardinality(b) <= private.cap_checkpoint_badges()
      and not exists (
        select 1 from pg_catalog.unnest(b) x
        where x is null or pg_catalog.char_length(x) > 60
           or x !~ '^[a-z0-9]+(-[a-z0-9]+)*(:[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)?)?$')
  $$;

-- -----------------------------------------------------------------------------
-- The table
-- -----------------------------------------------------------------------------
-- Times inside `skills` (lastAt, masteredAt) are epoch milliseconds, as on the device. streak_last_day,
-- goal_last_week and freeze_week are the device's local day and week numbers. freeze_used null means the
-- device's checkpoint had no freeze fields (older checkpoints). revision counts accepted changes.
create table if not exists public.mastery_checkpoints (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  version           smallint not null default 1,
  settled_through   timestamptz not null,
  skills            jsonb not null default '{}'::jsonb,
  xp                integer not null default 0,
  streak_days       integer not null default 0,
  streak_last_day   integer,
  best_streak_days  integer not null default 0,
  freeze_week       integer,
  freeze_used       smallint,
  goal_weeks_met    integer not null default 0,
  goal_run_weeks    integer not null default 0,
  goal_last_week    integer,
  weekly_goal_days  smallint not null default 3,
  badges            text[] not null default '{}',
  placement_at      timestamptz,
  revision          integer not null default 1,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint mastery_checkpoints_version check (version = 1),
  constraint mastery_checkpoints_settled check (settled_through >= timestamptz '1970-01-01 00:00:00+00' and settled_through < timestamptz '2100-01-01 00:00:00+00'),
  constraint mastery_checkpoints_skills check (private.checkpoint_skills_ok(skills)),
  constraint mastery_checkpoints_xp check (xp between 0 and 100000000),
  constraint mastery_checkpoints_streak check (streak_days between 0 and 100000 and best_streak_days between 0 and 100000),
  constraint mastery_checkpoints_streak_day check (streak_last_day is null or streak_last_day between 0 and 100000),
  constraint mastery_checkpoints_freeze check (
    (freeze_used is null and freeze_week is null)
    or (freeze_used between 0 and 7 and (freeze_week is null or freeze_week between 0 and 20000))),
  constraint mastery_checkpoints_goal check (
    goal_weeks_met between 0 and 10000 and goal_run_weeks between 0 and 10000
    and (goal_last_week is null or goal_last_week between 0 and 20000)
    and weekly_goal_days between 1 and 7),
  constraint mastery_checkpoints_badges check (private.checkpoint_badges_ok(badges)),
  constraint mastery_checkpoints_placement check (placement_at is null or (placement_at >= timestamptz '1970-01-01 00:00:00+00' and placement_at < timestamptz '2100-01-01 00:00:00+00')),
  constraint mastery_checkpoints_revision check (revision >= 1)
);

-- -----------------------------------------------------------------------------
-- Keeping the better of two checkpoints (mirrored in TypeScript by reconcileCheckpoints in
-- src/sync/checkpoint.ts; src/db/mastery-migration.test.ts checks the two agree)
-- -----------------------------------------------------------------------------

-- `base`'s skills, plus any skill only `other` has; each skill keeps the earliest masteredAt of the two.
create or replace function private.checkpoint_merge_skills(base jsonb, other jsonb) returns jsonb
  language plpgsql immutable set search_path = ''
  as $$
declare
  out jsonb := coalesce(base, '{}'::jsonb);
  k text;
  v jsonb;
  om jsonb;
  bm jsonb;
begin
  for k, v in select e.key, e.value from pg_catalog.jsonb_each(coalesce(other, '{}'::jsonb)) e loop
    if not (out ? k) then
      out := out || pg_catalog.jsonb_build_object(k, v);
    else
      om := v -> 'masteredAt';
      bm := out -> k -> 'masteredAt';
      if pg_catalog.jsonb_typeof(om) = 'number'
         and (pg_catalog.jsonb_typeof(bm) is distinct from 'number' or om::numeric < bm::numeric) then
        out := pg_catalog.jsonb_set(out, array[k, 'masteredAt'], om);
      end if;
    end if;
  end loop;
  return out;
end
$$;

create or replace function private.mastery_checkpoints_guard() returns trigger
  language plpgsql security definer set search_path = ''
  as $$
declare
  b public.mastery_checkpoints;
  o public.mastery_checkpoints;
  r public.mastery_checkpoints;
begin
  if tg_op = 'INSERT' then
    new.badges := array(select d.x from (select distinct u.x from pg_catalog.unnest(new.badges) u (x)) d order by d.x collate "C");
    new.revision := 1;
    new.created_at := pg_catalog.now();
    new.updated_at := pg_catalog.now();
    perform private.bump_write_counter(new.user_id, 'checkpoint_hour', private.cap_checkpoint_writes_per_hour(), interval '1 hour');
    perform private.bump_write_counter(new.user_id, 'checkpoint_day', private.cap_checkpoint_writes_per_day(), interval '1 day');
    return new;
  end if;

  if new.user_id is distinct from old.user_id then
    raise exception 'mastery_checkpoints.user_id cannot change' using errcode = '42501';
  end if;

  -- The later checkpoint is the base; on a tie the incoming one.
  if new.settled_through < old.settled_through then
    b := old; o := new;
  else
    b := new; o := old;
  end if;
  r := b;
  r.user_id := old.user_id;
  r.version := 1;
  r.skills := private.checkpoint_merge_skills(b.skills, o.skills);
  r.xp := greatest(old.xp, new.xp);
  r.best_streak_days := greatest(old.best_streak_days, new.best_streak_days);
  r.goal_weeks_met := greatest(old.goal_weeks_met, new.goal_weeks_met);
  r.badges := array(select d.x from (select distinct u.x from pg_catalog.unnest(old.badges || new.badges) u (x)) d order by d.x collate "C");
  r.placement_at := least(old.placement_at, new.placement_at);    -- least() ignores NULL
  r.weekly_goal_days := new.weekly_goal_days;
  r.created_at := old.created_at;
  r.revision := old.revision;
  r.updated_at := old.updated_at;

  if (r.settled_through, r.skills, r.xp, r.streak_days, r.streak_last_day, r.best_streak_days, r.freeze_week,
      r.freeze_used, r.goal_weeks_met, r.goal_run_weeks, r.goal_last_week, r.weekly_goal_days, r.badges, r.placement_at)
     is not distinct from
     (old.settled_through, old.skills, old.xp, old.streak_days, old.streak_last_day, old.best_streak_days, old.freeze_week,
      old.freeze_used, old.goal_weeks_met, old.goal_run_weeks, old.goal_last_week, old.weekly_goal_days, old.badges, old.placement_at) then
    return null;   -- nothing changes: no write, not counted
  end if;

  perform private.bump_write_counter(old.user_id, 'checkpoint_hour', private.cap_checkpoint_writes_per_hour(), interval '1 hour');
  perform private.bump_write_counter(old.user_id, 'checkpoint_day', private.cap_checkpoint_writes_per_day(), interval '1 day');
  r.revision := old.revision + 1;
  r.updated_at := pg_catalog.now();
  return r;
end
$$;

drop trigger if exists mastery_checkpoints_guard on public.mastery_checkpoints;
create trigger mastery_checkpoints_guard before insert or update on public.mastery_checkpoints
  for each row execute function private.mastery_checkpoints_guard();

-- -----------------------------------------------------------------------------
-- Row level security and privileges
-- -----------------------------------------------------------------------------
alter table public.mastery_checkpoints enable row level security;
alter table public.mastery_checkpoints force row level security;

drop policy if exists mastery_checkpoints_select_own on public.mastery_checkpoints;
create policy mastery_checkpoints_select_own on public.mastery_checkpoints for select to authenticated
  using (user_id = (select auth.uid()));
-- No insert, update or delete policy: the learner writes only through save_my_checkpoint(), and deleting the
-- account cascades. No policy for anon.

revoke all on table public.mastery_checkpoints from public, anon, authenticated;
grant select on public.mastery_checkpoints to authenticated;
grant select, insert, update, delete on public.mastery_checkpoints to service_role;

-- -----------------------------------------------------------------------------
-- save_my_checkpoint(cp, base_revision): caller = signed-in user.
--
-- `cp` is the device's Checkpoint (src/mastery/types.ts), camelCase:
--   { version: 1, settledThrough, skills: { id: SkillState }, totals: { xp, streakDays, streakLastDay,
--     bestStreakDays, freezeWeek?, freezeUsed?, goalWeeksMet, goalRunWeeks, goalLastWeek, weeklyGoalDays,
--     badges, placementAt } }
-- Times are epoch milliseconds. No other keys are allowed. settledThrough may not be more than a day ahead.
-- base_revision: null for an ordinary sync (the trigger keeps the better checkpoint). A number for a guest
-- merge: the revision the device merged against (0 = no row); if the row has changed since, nothing is
-- written and the answer is {status: 'conflict'} so the device can merge again.
-- Returns { status: 'saved' | 'unchanged' | 'conflict', revision }.
-- Errors: 28000 signed out, 22023 malformed or out of range, 54000 too large, 53400 too many writes.
-- -----------------------------------------------------------------------------
create or replace function public.save_my_checkpoint(cp jsonb, base_revision integer default null) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
declare
  uid uuid := auth.uid();
  t jsonb;
  max_ms numeric := pg_catalog.floor(extract(epoch from pg_catalog.now() + interval '1 day') * 1000);
  v_settled timestamptz;
  v_badges text[];
  v_freeze_used smallint;
  v_freeze_week integer;
  v_placement timestamptz;
  cur integer;
  rc integer;
  status text;
  tkeys constant text[] := array['xp', 'streakDays', 'streakLastDay', 'bestStreakDays', 'freezeWeek', 'freezeUsed',
    'goalWeeksMet', 'goalRunWeeks', 'goalLastWeek', 'weeklyGoalDays', 'badges', 'placementAt'];
  treq constant text[] := array['xp', 'streakDays', 'streakLastDay', 'bestStreakDays', 'goalWeeksMet', 'goalRunWeeks',
    'goalLastWeek', 'weeklyGoalDays', 'badges', 'placementAt'];
  bad constant text := 'invalid checkpoint';
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if cp is null or pg_catalog.jsonb_typeof(cp) <> 'object' then
    raise exception '%', bad using errcode = '22023';
  end if;
  if pg_catalog.octet_length(cp::text) > private.cap_checkpoint_payload_bytes() then
    raise exception 'checkpoint too large' using errcode = '54000';
  end if;
  t := cp -> 'totals';
  if not (cp ?& array['version', 'settledThrough', 'skills', 'totals'])
     or (cp - array['version', 'settledThrough', 'skills', 'totals']) <> '{}'::jsonb
     or cp -> 'version' <> '1'::jsonb
     or pg_catalog.jsonb_typeof(t) <> 'object' or not (t ?& treq) or (t - tkeys) <> '{}'::jsonb
     or not private.json_int_ok(cp -> 'settledThrough', 0, max_ms)
     or not private.json_int_ok(t -> 'xp', 0, 100000000)
     or not private.json_int_ok(t -> 'streakDays', 0, 100000)
     or not private.json_int_ok(t -> 'bestStreakDays', 0, 100000)
     or not private.json_int_ok(t -> 'goalWeeksMet', 0, 10000)
     or not private.json_int_ok(t -> 'goalRunWeeks', 0, 10000)
     or not private.json_int_ok(t -> 'weeklyGoalDays', 1, 7)
     or (pg_catalog.jsonb_typeof(t -> 'streakLastDay') <> 'null' and not private.json_int_ok(t -> 'streakLastDay', 0, 100000))
     or (pg_catalog.jsonb_typeof(t -> 'goalLastWeek') <> 'null' and not private.json_int_ok(t -> 'goalLastWeek', 0, 20000))
     or (pg_catalog.jsonb_typeof(t -> 'placementAt') <> 'null' and not private.json_int_ok(t -> 'placementAt', 0, max_ms))
     or (t ? 'freezeUsed' and pg_catalog.jsonb_typeof(t -> 'freezeUsed') <> 'null' and not private.json_int_ok(t -> 'freezeUsed', 0, 7))
     or (t ? 'freezeWeek' and pg_catalog.jsonb_typeof(t -> 'freezeWeek') <> 'null' and not private.json_int_ok(t -> 'freezeWeek', 0, 20000))
     or pg_catalog.jsonb_typeof(t -> 'badges') <> 'array'
     or pg_catalog.jsonb_array_length(t -> 'badges') > private.cap_checkpoint_badges()
     or exists (select 1 from pg_catalog.jsonb_array_elements(t -> 'badges') e where pg_catalog.jsonb_typeof(e) <> 'string')
     or not private.checkpoint_skills_ok(cp -> 'skills')
  then
    raise exception '%', bad using errcode = '22023';
  end if;
  if base_revision is not null and base_revision < 0 then
    raise exception '%', bad using errcode = '22023';
  end if;

  v_settled := timestamptz 'epoch' + (cp -> 'settledThrough')::numeric * interval '1 millisecond';
  v_badges := array(select pg_catalog.jsonb_array_elements_text(t -> 'badges'));
  v_placement := case when pg_catalog.jsonb_typeof(t -> 'placementAt') = 'number'
                      then timestamptz 'epoch' + (t -> 'placementAt')::numeric * interval '1 millisecond' end;
  -- Freeze fields: both absent means an older checkpoint without them; otherwise a missing count is 0.
  if (t ? 'freezeUsed') or (t ? 'freezeWeek') then
    v_freeze_used := coalesce((t ->> 'freezeUsed')::smallint, 0);
    v_freeze_week := (t ->> 'freezeWeek')::integer;
  end if;

  -- One save at a time per learner, so the revision check and the write cannot be raced.
  perform private.lock_user_rows(uid);
  select c.revision into cur from public.mastery_checkpoints c where c.user_id = uid for update;
  if base_revision is not null and base_revision <> coalesce(cur, 0) then
    return pg_catalog.jsonb_build_object('status', 'conflict', 'revision', coalesce(cur, 0));
  end if;

  begin
    if cur is null then
      insert into public.mastery_checkpoints
        (user_id, version, settled_through, skills, xp, streak_days, streak_last_day, best_streak_days, freeze_week,
         freeze_used, goal_weeks_met, goal_run_weeks, goal_last_week, weekly_goal_days, badges, placement_at)
      values
        (uid, 1, v_settled, cp -> 'skills', (t ->> 'xp')::integer, (t ->> 'streakDays')::integer,
         (t ->> 'streakLastDay')::integer, (t ->> 'bestStreakDays')::integer, v_freeze_week, v_freeze_used,
         (t ->> 'goalWeeksMet')::integer, (t ->> 'goalRunWeeks')::integer, (t ->> 'goalLastWeek')::integer,
         (t ->> 'weeklyGoalDays')::smallint, v_badges, v_placement);
      status := 'saved';
    else
      update public.mastery_checkpoints c set
        settled_through = v_settled, skills = cp -> 'skills', xp = (t ->> 'xp')::integer,
        streak_days = (t ->> 'streakDays')::integer, streak_last_day = (t ->> 'streakLastDay')::integer,
        best_streak_days = (t ->> 'bestStreakDays')::integer, freeze_week = v_freeze_week, freeze_used = v_freeze_used,
        goal_weeks_met = (t ->> 'goalWeeksMet')::integer, goal_run_weeks = (t ->> 'goalRunWeeks')::integer,
        goal_last_week = (t ->> 'goalLastWeek')::integer, weekly_goal_days = (t ->> 'weeklyGoalDays')::smallint,
        badges = v_badges, placement_at = v_placement
      where c.user_id = uid;
      get diagnostics rc = row_count;
      status := case when rc = 1 then 'saved' else 'unchanged' end;
    end if;
  exception when check_violation or not_null_violation then
    -- For example badges of the wrong shape, or a union of skills over the cap.
    raise exception '%', bad using errcode = '22023';
  end;

  select c.revision into cur from public.mastery_checkpoints c where c.user_id = uid;
  return pg_catalog.jsonb_build_object('status', status, 'revision', cur);
end
$$;

-- -----------------------------------------------------------------------------
-- export_my_data(): as in 0001, plus `mastery_checkpoint` (the caller's row or null).
-- -----------------------------------------------------------------------------
create or replace function public.export_my_data() returns jsonb
  language plpgsql stable security definer set search_path = ''
  as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  return pg_catalog.jsonb_build_object(
    'exported_at', pg_catalog.now(),
    'account', (
      select pg_catalog.jsonb_build_object(
        'user_id', u.id,
        'email', case when u.email is null or pg_catalog.lower(u.email) like '%@accounts.invalid'
                      then null else u.email end,
        'created_at', u.created_at)
      from auth.users u where u.id = uid),
    'profile', (select pg_catalog.to_jsonb(p) from public.profiles p where p.user_id = uid),
    'adult_contact', (select pg_catalog.to_jsonb(c) from public.adult_contacts c where c.user_id = uid),
    'account_secrets', (
      select pg_catalog.jsonb_build_object(
        'has_recovery_code', true,
        'failed_attempts', s.failed_attempts,
        'last_failed_at', s.last_failed_at,
        'locked_until', s.locked_until,
        'created_at', s.created_at,
        'updated_at', s.updated_at)
      from public.account_secrets s where s.user_id = uid),
    'lesson_progress', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(l) order by l.lesson_id)
      from public.lesson_progress l where l.user_id = uid), '[]'::jsonb),
    'attempts', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(a) order by a.id)
      from public.attempts a where a.user_id = uid), '[]'::jsonb),
    'game_scores', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(g) order by g.id)
      from public.game_scores g where g.user_id = uid), '[]'::jsonb),
    'mock_results', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(m) order by m.id)
      from public.mock_results m where m.user_id = uid), '[]'::jsonb),
    'mastery_checkpoint', (select pg_catalog.to_jsonb(k) from public.mastery_checkpoints k where k.user_id = uid)
  );
end
$$;

-- -----------------------------------------------------------------------------
-- Function privileges
-- -----------------------------------------------------------------------------
revoke all on function private.cap_checkpoint_skills() from public, anon, authenticated;
revoke all on function private.cap_checkpoint_skills_bytes() from public, anon, authenticated;
revoke all on function private.cap_checkpoint_badges() from public, anon, authenticated;
revoke all on function private.cap_checkpoint_payload_bytes() from public, anon, authenticated;
revoke all on function private.cap_checkpoint_writes_per_hour() from public, anon, authenticated;
revoke all on function private.cap_checkpoint_writes_per_day() from public, anon, authenticated;
revoke all on function private.checkpoint_merge_skills(jsonb, jsonb) from public, anon, authenticated;
revoke all on function private.mastery_checkpoints_guard() from public, anon, authenticated;
-- The CHECK functions are pure (they read no table); the roles that may write rows need EXECUTE on them.
revoke all on function private.json_int_ok(jsonb, numeric, numeric) from public, anon, authenticated;
revoke all on function private.checkpoint_skills_ok(jsonb) from public, anon, authenticated;
revoke all on function private.checkpoint_badges_ok(text[]) from public, anon, authenticated;
grant execute on function private.checkpoint_skills_ok(jsonb), private.checkpoint_badges_ok(text[]) to service_role;

revoke all on function public.save_my_checkpoint(jsonb, integer) from public, anon, authenticated, service_role;
grant execute on function public.save_my_checkpoint(jsonb, integer) to authenticated;
revoke all on function public.export_my_data() from public, anon, authenticated, service_role;
grant execute on function public.export_my_data() to authenticated;
