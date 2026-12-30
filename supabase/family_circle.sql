-- Family Circle. Run in the Supabase SQL editor. Safe to run again.
--
-- Small invite-only groups (up to 8 people, up to 5 circles each). A member chooses what each circle sees: meals logged
-- (a count, never which foods or calories), water, and steps. Weight, calories and food names are never stored here.
-- The tables have no access policies, so the app cannot read or write them directly. Everything goes through the
-- functions below, and circle_overview is the only one that returns other people's numbers.

create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 30),
  code text not null unique,
  owner_id uuid not null,
  goal_kind text not null default 'meals' check (goal_kind in ('meals', 'water', 'steps')),
  goal_days smallint not null default 5 check (goal_days between 1 and 7),
  created_at timestamptz not null default now()
);

create table if not exists public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 24),
  share_meals boolean not null default true,
  share_water boolean not null default true,
  share_steps boolean not null default false,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (circle_id, user_id)
);
create index if not exists circle_members_user on public.circle_members (user_id);

-- One row per person per day, kept for 14 days. Something no circle of theirs may see is stored as null.
create table if not exists public.circle_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  meals smallint check (meals between 0 and 3),
  water_ml integer check (water_ml between 0 and 20000),
  water_goal integer check (water_goal between 500 and 10000),
  steps integer check (steps between 0 and 200000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- Ready-made cheers only, one per person per day, so there is no free text to moderate.
create table if not exists public.circle_cheers (
  circle_id uuid not null,
  from_user uuid not null,
  to_user uuid not null,
  day date not null default current_date,
  kind text not null check (kind in ('clap', 'water', 'walk', 'meal')),
  created_at timestamptz not null default now(),
  primary key (circle_id, from_user, to_user, day),
  foreign key (circle_id, from_user) references public.circle_members (circle_id, user_id) on delete cascade,
  foreign key (circle_id, to_user) references public.circle_members (circle_id, user_id) on delete cascade
);

alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_days enable row level security;
alter table public.circle_cheers enable row level security;
revoke all on public.circles, public.circle_members, public.circle_days, public.circle_cheers from public, anon, authenticated;

-- When someone leaves, is removed or deletes their account: an empty circle goes, and the longest-standing member
-- takes over one whose owner left. Their shared days go once they are in no circle at all.
create or replace function public.circle_after_leave()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.circles c where c.id = old.circle_id
    and not exists (select 1 from public.circle_members m where m.circle_id = c.id);
  update public.circles c set owner_id = (
      select m.user_id from public.circle_members m where m.circle_id = c.id order by m.joined_at, m.user_id limit 1)
    where c.id = old.circle_id and c.owner_id = old.user_id;
  delete from public.circle_days d where d.user_id = old.user_id
    and not exists (select 1 from public.circle_members m where m.user_id = old.user_id);
  return null;
end $$;
drop trigger if exists circle_after_leave on public.circle_members;
create trigger circle_after_leave after delete on public.circle_members
  for each row execute function public.circle_after_leave();

-- ── Internal helpers ──

create or replace function public.circle_me()
returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'sign_in'; end if;
  return auth.uid();
end $$;

create or replace function public.circle_new_code()
returns text language sql volatile set search_path = '' as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
$$;

create or replace function public.circle_clean(p text, p_max int)
returns text language plpgsql immutable set search_path = '' as $$
declare t text := trim(regexp_replace(coalesce(p, ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
begin
  if t = '' then raise exception 'name_needed'; end if;
  return trim(left(t, p_max));
end $$;

-- ── What the app calls ──

create or replace function public.create_circle(p_name text, p_me text, p_meals boolean, p_water boolean, p_steps boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.circle_me(); cid uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if (select count(*) from public.circle_members m where m.user_id = me) >= 5 then raise exception 'too_many_circles'; end if;
  insert into public.circles (name, code, owner_id) values (public.circle_clean(p_name, 30), public.circle_new_code(), me) returning id into cid;
  insert into public.circle_members (circle_id, user_id, name, share_meals, share_water, share_steps)
    values (cid, me, public.circle_clean(p_me, 24), coalesce(p_meals, false), coalesce(p_water, false), coalesce(p_steps, false));
  return cid;
end $$;

-- Shown before joining, so people know which circle the code opens and how many are in it. No names or numbers.
create or replace function public.preview_circle(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform public.circle_me();
  select jsonb_build_object('name', c.name, 'members', (select count(*) from public.circle_members m where m.circle_id = c.id))
    into r from public.circles c where c.code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'));
  if r is null then raise exception 'bad_code'; end if;
  return r;
end $$;

create or replace function public.join_circle(p_code text, p_me text, p_meals boolean, p_water boolean, p_steps boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.circle_me(); cid uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  -- the lock makes two people taking the last place wait for each other
  select c.id into cid from public.circles c
    where c.code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')) for update;
  if cid is null then raise exception 'bad_code'; end if;
  if exists (select 1 from public.circle_members m where m.circle_id = cid and m.user_id = me) then return cid; end if;
  if (select count(*) from public.circle_members m where m.circle_id = cid) >= 8 then raise exception 'circle_full'; end if;
  if (select count(*) from public.circle_members m where m.user_id = me) >= 5 then raise exception 'too_many_circles'; end if;
  insert into public.circle_members (circle_id, user_id, name, share_meals, share_water, share_steps)
    values (cid, me, public.circle_clean(p_me, 24), coalesce(p_meals, false), coalesce(p_water, false), coalesce(p_steps, false));
  return cid;
end $$;

create or replace function public.update_my_membership(p_circle uuid, p_me text, p_meals boolean, p_water boolean, p_steps boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.circle_me();
begin
  update public.circle_members m set name = public.circle_clean(p_me, 24), share_meals = coalesce(p_meals, false),
      share_water = coalesce(p_water, false), share_steps = coalesce(p_steps, false)
    where m.circle_id = p_circle and m.user_id = me;
  if not found then raise exception 'not_a_member'; end if;
  -- what no circle may see any more is wiped, not just hidden
  update public.circle_days d set
      meals = case when s.meals then d.meals end,
      water_ml = case when s.water then d.water_ml end, water_goal = case when s.water then d.water_goal end,
      steps = case when s.steps then d.steps end
    from (select bool_or(m.share_meals) meals, bool_or(m.share_water) water, bool_or(m.share_steps) steps
          from public.circle_members m where m.user_id = me) s
    where d.user_id = me;
end $$;

create or replace function public.leave_circle(p_circle uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.circle_members m where m.circle_id = p_circle and m.user_id = public.circle_me();
$$;

create or replace function public.edit_circle(p_circle uuid, p_name text, p_goal_kind text, p_goal_days int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.circles c set name = public.circle_clean(p_name, 30), goal_kind = p_goal_kind, goal_days = p_goal_days
    where c.id = p_circle and c.owner_id = public.circle_me();
  if not found then raise exception 'owner_only'; end if;
end $$;

-- The invite code changes too, so a removed person cannot walk back in with the old one.
create or replace function public.remove_circle_member(p_circle uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.circle_me();
begin
  if p_user = me then raise exception 'use_leave'; end if;
  update public.circles c set code = public.circle_new_code() where c.id = p_circle and c.owner_id = me;
  if not found then raise exception 'owner_only'; end if;
  delete from public.circle_members m where m.circle_id = p_circle and m.user_id = p_user;
end $$;

create or replace function public.renew_circle_code(p_circle uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare c_new text;
begin
  update public.circles c set code = public.circle_new_code() where c.id = p_circle and c.owner_id = public.circle_me() returning c.code into c_new;
  if c_new is null then raise exception 'owner_only'; end if;
  return c_new;
end $$;

-- p_days: [{"day":"2026-12-30","meals":2,"water_ml":1500,"water_goal":2800,"steps":4200}, ...]
create or replace function public.share_my_days(p_days jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.circle_me(); s record;
begin
  select bool_or(m.share_meals) meals, bool_or(m.share_water) water, bool_or(m.share_steps) steps, count(*) n
    into s from public.circle_members m where m.user_id = me;
  if s.n = 0 then return; end if;
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) > 10 then raise exception 'bad_days'; end if;
  insert into public.circle_days as d (user_id, day, meals, water_ml, water_goal, steps)
    select distinct on (x.day) me, x.day,
      case when s.meals then least(3, greatest(0, x.meals)) end,
      case when s.water then least(20000, greatest(0, x.water_ml)) end,
      case when s.water then least(10000, greatest(500, x.water_goal)) end,
      case when s.steps then least(200000, greatest(0, x.steps)) end
    from jsonb_to_recordset(p_days) as x(day date, meals int, water_ml int, water_goal int, steps int)
    where x.day between current_date - 8 and current_date + 1
  on conflict (user_id, day) do update set meals = excluded.meals, water_ml = excluded.water_ml,
    water_goal = excluded.water_goal, steps = excluded.steps, updated_at = now();
  delete from public.circle_days d where d.user_id = me and d.day < current_date - 14;
end $$;

create or replace function public.send_cheer(p_circle uuid, p_to uuid, p_kind text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.circle_me();
begin
  if p_to = me then raise exception 'not_yourself'; end if;
  if (select count(*) from public.circle_members m where m.circle_id = p_circle and m.user_id in (me, p_to)) <> 2 then raise exception 'not_a_member'; end if;
  insert into public.circle_cheers (circle_id, from_user, to_user, kind) values (p_circle, me, p_to, p_kind)
  on conflict (circle_id, from_user, to_user, day) do update set kind = excluded.kind, created_at = now();
end $$;

-- Every circle I am in, its members, and the days each of them lets that circle see.
create or replace function public.circle_overview(p_from date, p_to date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (select public.circle_me() as id)
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'code', c.code, 'goalKind', c.goal_kind, 'goalDays', c.goal_days, 'mine', c.owner_id = me.id,
    'members', (
      select jsonb_agg(jsonb_build_object(
        'id', m.user_id, 'name', m.name, 'me', m.user_id = me.id, 'owner', m.user_id = c.owner_id,
        'shares', jsonb_build_object('meals', m.share_meals, 'water', m.share_water, 'steps', m.share_steps),
        'days', (
          select coalesce(jsonb_agg(jsonb_build_object('day', d.day,
              'meals', case when m.share_meals then d.meals end,
              'waterMl', case when m.share_water then d.water_ml end, 'waterGoal', case when m.share_water then d.water_goal end,
              'steps', case when m.share_steps then d.steps end) order by d.day), '[]'::jsonb)
          from public.circle_days d
          where d.user_id = m.user_id and d.day between greatest(p_from, p_to - 6) and p_to),
        'cheeredToday', exists (select 1 from public.circle_cheers h
          where h.circle_id = c.id and h.from_user = me.id and h.to_user = m.user_id and h.day = current_date)
      ) order by m.user_id <> me.id, m.joined_at)
      from public.circle_members m where m.circle_id = c.id),
    'cheers', (
      select coalesce(jsonb_agg(jsonb_build_object('from', f.name, 'kind', h.kind, 'at', h.created_at) order by h.created_at desc), '[]'::jsonb)
      from public.circle_cheers h join public.circle_members f on f.circle_id = h.circle_id and f.user_id = h.from_user
      where h.circle_id = c.id and h.to_user = me.id and h.day >= current_date - 2)
  ) order by mine.joined_at), '[]'::jsonb)
  from me join public.circle_members mine on mine.user_id = me.id join public.circles c on c.id = mine.circle_id;
$$;

-- Only signed-in people may call these; the helpers are for the functions above and nobody else.
do $$
declare f text;
begin
  foreach f in array array['circle_after_leave()', 'circle_me()', 'circle_new_code()', 'circle_clean(text,int)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['create_circle(text,text,boolean,boolean,boolean)', 'preview_circle(text)',
    'join_circle(text,text,boolean,boolean,boolean)', 'update_my_membership(uuid,text,boolean,boolean,boolean)', 'leave_circle(uuid)',
    'edit_circle(uuid,text,text,int)', 'remove_circle_member(uuid,uuid)', 'renew_circle_code(uuid)', 'share_my_days(jsonb)',
    'send_cheer(uuid,uuid,text)', 'circle_overview(date,date)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
notify pgrst, 'reload schema';
