-- Run once in the Supabase SQL editor. Holds the emails of people waiting for Wellora Pro.
-- The app can add a row but cannot read any: view the list in the Supabase dashboard.
create table if not exists public.pro_waitlist (
  email      text primary key check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  user_id    uuid references auth.users(id) on delete cascade,
  source     text check (length(source) <= 40),
  created_at timestamptz not null default now()
);

alter table public.pro_waitlist enable row level security;

drop policy if exists "join the waitlist" on public.pro_waitlist;
create policy "join the waitlist" on public.pro_waitlist
  for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

revoke all on public.pro_waitlist from anon, authenticated;
grant insert on public.pro_waitlist to anon, authenticated;
