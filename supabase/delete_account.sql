-- Run once in the Supabase SQL editor. Lets a signed-in user permanently delete
-- their own account and all of their data (App Store guideline 5.1.1(v)).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  -- Per-table cleanup; skipped quietly if a table/column doesn't exist in your project.
  begin delete from public.meal_entries    where user_id = uid; exception when others then null; end;
  begin delete from public.hydration_entries where user_id = uid; exception when others then null; end;
  begin delete from public.weight_logs     where user_id = uid; exception when others then null; end;
  begin delete from public.wearable_days   where user_id = uid; exception when others then null; end;
  begin delete from public.user_profiles   where user_id = uid; exception when others then null; end;
  begin delete from public.users           where id = uid;      exception when others then null; end;

  begin delete from public.pro_waitlist where user_id = uid or email = (select lower(email) from auth.users where id = uid); exception when others then null; end;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
