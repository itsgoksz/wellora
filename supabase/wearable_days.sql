-- Apple Watch / HealthKit daily snapshots (replaces storing them in auth user_metadata,
-- which is copied into every JWT and breaks once it grows). Run once in the Supabase SQL editor.
create table if not exists public.wearable_days (
  user_id    uuid not null references auth.users(id) on delete cascade,
  date       text not null,                -- local calendar day, YYYY-MM-DD
  payload    jsonb not null,               -- same shape the app already caches per day
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.wearable_days enable row level security;

create policy "wearable_days_select_own" on public.wearable_days
  for select using (auth.uid() = user_id);
create policy "wearable_days_insert_own" on public.wearable_days
  for insert with check (auth.uid() = user_id);
create policy "wearable_days_update_own" on public.wearable_days
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
