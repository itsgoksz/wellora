-- Run once in the Supabase SQL editor.
-- Counts dishes people searched for and did not find. Holds only the dish name and a counter: no user id, no time per person.
create table if not exists public.missed_foods (
  name text primary key check (length(name) between 4 and 48),
  hits integer not null default 1,
  first_seen date not null default current_date,
  last_seen date not null default current_date,
  done boolean not null default false          -- set to true once the dish has been added
);
alter table public.missed_foods enable row level security;
-- no policies: the app can only call the function below, nobody can read the list from the app

create or replace function public.report_missed_food(p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  n text := lower(regexp_replace(trim(p_name), '\s+', ' ', 'g'));
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if n is null or length(n) not between 4 and 48 or n !~ '^[a-z][a-z0-9 ,&()/.-]*$' then return; end if;
  insert into public.missed_foods as m (name) values (n)
  on conflict (name) do update set hits = m.hits + 1, last_seen = current_date;
end;
$$;
revoke all on function public.report_missed_food(text) from public, anon;
grant execute on function public.report_missed_food(text) to authenticated;

-- The to-do list, most wanted first. A tap on "Ask us to add" counts as 3 searches. Open it in the Supabase table editor
-- or run: select * from public.most_missed_dishes limit 100;
create or replace view public.most_missed_dishes with (security_invoker = true) as
select name, sum(hits)::int as searches, sum(asks)::int as requests, sum(hits + 3 * asks)::int as score, max(last_seen) as last_seen
from (
  select m.name, m.hits, 0 as asks, m.last_seen from public.missed_foods m where not m.done
  union all
  select lower(trim(r.food_name)), 0, 1, r.reported_at::date from public.food_reports r
  where r.corrected ->> 'request' = 'true' and not r.reviewed
) t
group by name
order by score desc, last_seen desc;
revoke all on public.most_missed_dishes from anon, authenticated;
