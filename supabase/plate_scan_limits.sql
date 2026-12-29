-- Run once in the Supabase SQL editor. Daily scan counter for the scan-plate edge function.
-- Users cannot read or change it directly; only the edge function (service role) can.
create table if not exists public.plate_scan_usage (
  user_id uuid not null,
  day     date not null,
  count   integer not null default 0,
  primary key (user_id, day)
);
alter table public.plate_scan_usage enable row level security;  -- no policies = no client access

create or replace function public.consume_plate_scan(p_user uuid, p_limit integer)
returns table(allowed boolean, used integer)
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Asia/Kolkata')::date; c integer;
begin
  insert into public.plate_scan_usage as t (user_id, day, count) values (p_user, d, 1)
  on conflict (user_id, day) do update set count = t.count + 1 where t.count < p_limit
  returning t.count into c;
  if c is null then
    select t.count into c from public.plate_scan_usage t where t.user_id = p_user and t.day = d;
    return query select false, coalesce(c, p_limit);
  end if;
  return query select true, c;
end $$;

create or replace function public.refund_plate_scan(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update public.plate_scan_usage set count = greatest(0, count - 1)
  where user_id = p_user and day = (now() at time zone 'Asia/Kolkata')::date;
$$;

revoke all on function public.consume_plate_scan(uuid, integer) from public, anon, authenticated;
revoke all on function public.refund_plate_scan(uuid) from public, anon, authenticated;
grant execute on function public.consume_plate_scan(uuid, integer) to service_role;
grant execute on function public.refund_plate_scan(uuid) to service_role;
