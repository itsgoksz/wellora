-- Run in the Supabase SQL editor. Safe to run again: it replaces the earlier version.
-- Lets a signed-in user permanently delete their own account and all of their data (App Store guideline 5.1.1(v)).
--
-- Ids are compared as text because some tables store user_id as text and others as uuid. A table or column that does
-- not exist in this project is skipped. Any other error stops the whole deletion and undoes it, so the app never says
-- "deleted" while data is left behind.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me text := auth.uid()::text;
  my_email text;
  t text;
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  select lower(u.email) into my_email from auth.users u where u.id = auth.uid();

  foreach t in array array[
    'meal_entries', 'hydration_entries', 'weight_logs', 'wearable_syncs', 'wearable_days',
    'barcode_checks', 'cloud_scan_usage', 'plate_scan_usage', 'pro_waitlist', 'user_profiles',
    'circle_members', 'circle_days'
  ] loop
    begin
      execute format('delete from public.%I where user_id::text = $1', t) using me;
    exception when undefined_table or undefined_column then null;
    end;
  end loop;

  -- joined the waitlist before signing in: only the email links the row to this person
  begin
    delete from public.pro_waitlist w where lower(w.email) = my_email;
  exception when undefined_table or undefined_column then null;
  end;

  -- products added from a label stay for everyone, without the link to this person
  begin
    update public.community_barcodes b set submitted_by = null where b.submitted_by::text = me;
  exception when undefined_table or undefined_column then null;
  end;

  begin
    delete from public.users u where u.id::text = me;
  exception when undefined_table or undefined_column then null;
  end;

  delete from auth.users u where u.id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
