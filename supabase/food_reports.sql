-- Corrections reported from the app. Reviewed by hand; nothing here changes the shared catalogue automatically.
create table if not exists public.food_reports (
  id uuid primary key default gen_random_uuid(),
  food_name text not null,
  barcode text,
  original jsonb,
  corrected jsonb not null,
  note text,
  reported_at timestamptz not null default now(),
  reviewed boolean not null default false
);
alter table public.food_reports enable row level security;
-- anyone signed in may report; nobody can read other people's reports from the app
create policy "insert reports" on public.food_reports for insert to authenticated with check (true);
