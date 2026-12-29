-- Server-side food search for Wellora. Run once in the Supabase SQL editor
-- (after the base schema that creates public.food_items and the pg_trgm extension).

create extension if not exists pg_trgm;

alter table public.food_items add column if not exists barcode text;

create index if not exists idx_food_items_barcode on public.food_items (barcode) where barcode is not null;
create index if not exists idx_food_items_brand_trgm on public.food_items using gin (brand gin_trgm_ops);
-- (idx_food_items_trgm on food_name already exists in the base schema)

-- Ranked search: prefix matches first, then verified entries, then trigram similarity, then shorter names.
create or replace function public.search_food_items(q text, lim int default 24)
returns table (
  food_name text, brand text, category text, serving_unit text,
  calories int, protein numeric, carbs numeric, fats numeric, fibre numeric,
  is_verified boolean, source text, barcode text
)
language sql stable
as $$
  select f.food_name, f.brand, f.category, f.serving_unit,
         f.calories, f.protein, f.carbs, f.fats, f.fibre,
         f.is_verified, f.source, f.barcode
  from public.food_items f
  where f.food_name ilike '%' || q || '%' or f.brand ilike '%' || q || '%'
  order by (f.food_name ilike q || '%') desc,
           f.is_verified desc,
           similarity(f.food_name, q) desc,
           length(f.food_name) asc
  limit least(greatest(lim, 1), 50);
$$;

grant execute on function public.search_food_items(text, int) to anon, authenticated;
