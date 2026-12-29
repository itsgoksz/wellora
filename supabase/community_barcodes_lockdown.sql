-- Run once in the Supabase SQL editor.
-- Community barcodes: anyone can read; a signed-in user can only add rows as themselves
-- and only change rows they submitted. Values must be sane.
drop policy if exists "Authenticated users can contribute barcodes" on public.community_barcodes;
drop policy if exists "Authenticated users can update barcodes" on public.community_barcodes;

create policy "contribute own barcodes" on public.community_barcodes
  for insert to authenticated
  with check (submitted_by = auth.uid()::text);

create policy "update own barcodes" on public.community_barcodes
  for update to authenticated
  using (submitted_by = auth.uid()::text)
  with check (submitted_by = auth.uid()::text);

alter table public.community_barcodes
  drop constraint if exists community_barcodes_sane;
alter table public.community_barcodes
  add constraint community_barcodes_sane check (
    calories between 0 and 5000
    and protein between 0 and 500 and carbs between 0 and 500
    and fats between 0 and 500 and fibre between 0 and 200
    and (pack_weight_g is null or pack_weight_g between 1 and 20000)
    and length(food_name) between 1 and 200
  ) not valid;
