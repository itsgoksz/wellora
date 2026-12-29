-- Run once in the Supabase SQL editor. Generic daily counter for cloud scan functions (used by read-label).
-- No client access: RLS on, no policies, functions callable only by the edge function (service role).
create table if not exists public.cloud_scan_usage (
  user_id uuid not null,
  kind    text not null,
  day     date not null,
  count   integer not null default 0,
  primary key (user_id, kind, day)
);
alter table public.cloud_scan_usage enable row level security;

create or replace function public.consume_cloud_scan(p_user uuid, p_kind text, p_limit integer)
returns table(allowed boolean, used integer)
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Asia/Kolkata')::date; c integer;
begin
  insert into public.cloud_scan_usage as t (user_id, kind, day, count) values (p_user, p_kind, d, 1)
  on conflict (user_id, kind, day) do update set count = t.count + 1 where t.count < p_limit
  returning t.count into c;
  if c is null then
    select t.count into c from public.cloud_scan_usage t where t.user_id = p_user and t.kind = p_kind and t.day = d;
    return query select false, coalesce(c, p_limit);
  end if;
  return query select true, c;
end $$;

create or replace function public.refund_cloud_scan(p_user uuid, p_kind text)
returns void language sql security definer set search_path = public as $$
  update public.cloud_scan_usage set count = greatest(0, count - 1)
  where user_id = p_user and kind = p_kind and day = (now() at time zone 'Asia/Kolkata')::date;
$$;

revoke all on function public.consume_cloud_scan(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.refund_cloud_scan(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_cloud_scan(uuid, text, integer) to service_role;
grant execute on function public.refund_cloud_scan(uuid, text) to service_role;
