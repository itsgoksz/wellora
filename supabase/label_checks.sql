-- Run once in the Supabase SQL editor (after community_barcodes_lockdown.sql).
-- 1. "It matches": one vote per person for a label another user added.
-- 2. A label nobody can eat (more than pure fat, or more nutrients than weight) is refused.
create table if not exists public.barcode_checks (
  barcode text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  checked_at timestamptz not null default now(),
  primary key (barcode, user_id)
);
alter table public.barcode_checks enable row level security;
-- no policies: the table is only reached through the function below

create or replace function public.confirm_barcode(p_barcode text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  total integer;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  -- the product must exist, and nobody can vote for their own entry
  if not exists (
    select 1 from public.community_barcodes b
    where b.barcode = p_barcode and b.submitted_by is distinct from auth.uid()::text
  ) then return 0; end if;
  insert into public.barcode_checks (barcode, user_id) values (p_barcode, auth.uid()) on conflict do nothing;
  select count(*) into total from public.barcode_checks c where c.barcode = p_barcode;
  update public.community_barcodes set confirmations = 1 + total where barcode = p_barcode;
  return total;
end;
$$;
revoke all on function public.confirm_barcode(text) from public, anon;
grant execute on function public.confirm_barcode(text) to authenticated;

-- App users cannot set the count themselves, and votes stop counting when the numbers change.
create or replace function public.guard_barcode_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.confirmations := 1; end if;
  elsif (new.calories, new.protein, new.carbs, new.fats, new.pack_weight_g)
        is distinct from (old.calories, old.protein, old.carbs, old.fats, old.pack_weight_g) then
    delete from public.barcode_checks c where c.barcode = new.barcode;
    new.confirmations := 1;
  elsif auth.uid() is not null and auth.uid()::text = old.submitted_by then
    new.confirmations := old.confirmations;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_barcode_row on public.community_barcodes;
create trigger guard_barcode_row before insert or update on public.community_barcodes
  for each row execute function public.guard_barcode_row();

alter table public.community_barcodes drop constraint if exists community_barcodes_possible;
alter table public.community_barcodes add constraint community_barcodes_possible check (
  calories <= 9.1 * coalesce(pack_weight_g, 100) + 5
  and protein + carbs + fats <= 1.06 * coalesce(pack_weight_g, 100) + 2
) not valid;
