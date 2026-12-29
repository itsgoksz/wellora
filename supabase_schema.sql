-- ==============================================================================
-- WELLORA SUPABASE POSTGRESQL SCHEMA, FOOD DIRECTORY & STRICT RLS SETUP
-- ==============================================================================
-- Paste this script into Supabase Dashboard -> SQL Editor and click 'Run'.
-- Enables pg_trgm fast fuzzy food search, strict per-user Auth RLS isolation,
-- and the shared verified Indian food & community barcode directory.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. USERS & PROFILES
CREATE TABLE IF NOT EXISTS public.users (
    id TEXT PRIMARY KEY DEFAULT auth.uid()::TEXT,
    email TEXT UNIQUE,
    phone TEXT UNIQUE,
    name TEXT,
    auth_provider TEXT DEFAULT 'guest',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.user_profiles (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT UNIQUE NOT NULL,
    gender TEXT DEFAULT 'male',
    age INTEGER DEFAULT 28,
    height_cm NUMERIC DEFAULT 175.0,
    current_weight_kg NUMERIC DEFAULT 80.0,
    starting_weight_kg NUMERIC DEFAULT 80.0,
    target_weight_kg NUMERIC DEFAULT 72.0,
    activity_level TEXT DEFAULT 'moderate',
    weekly_pace_kg NUMERIC DEFAULT 0.5,
    goal_type TEXT DEFAULT 'lose_fat',
    diet_preference TEXT DEFAULT 'omnivore',
    onboarding_completed BOOLEAN DEFAULT false,
    bmr NUMERIC DEFAULT 1759.0,
    tdee NUMERIC DEFAULT 2726.0,
    daily_calorie_target INTEGER DEFAULT 2176,
    daily_protein_target NUMERIC DEFAULT 144.0,
    daily_carbs_target NUMERIC DEFAULT 265.0,
    daily_fats_target NUMERIC DEFAULT 60.0,
    daily_fibre_target NUMERIC DEFAULT 30.0,
    daily_water_target_ml INTEGER DEFAULT 2800,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS goal_type TEXT DEFAULT 'lose_fat';
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS diet_preference TEXT DEFAULT 'omnivore';
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT false;

-- 2. MEAL ENTRIES
CREATE TABLE IF NOT EXISTS public.meal_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    meal_name TEXT NOT NULL,
    meal_type TEXT DEFAULT 'snack',
    calories INTEGER NOT NULL DEFAULT 0,
    protein NUMERIC DEFAULT 0,
    carbs NUMERIC DEFAULT 0,
    fats NUMERIC DEFAULT 0,
    fibre NUMERIC DEFAULT 0,
    items JSONB DEFAULT '[]'::jsonb,
    date TEXT NOT NULL, -- YYYY-MM-DD
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. HYDRATION / WATER ENTRIES
CREATE TABLE IF NOT EXISTS public.hydration_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    volume_ml INTEGER NOT NULL,
    beverage_type TEXT DEFAULT 'water',
    date TEXT NOT NULL, -- YYYY-MM-DD
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. WEIGHT LOGS
CREATE TABLE IF NOT EXISTS public.weight_logs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    weight_kg NUMERIC NOT NULL,
    date TEXT NOT NULL, -- YYYY-MM-DD
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. WEARABLE / APPLE WATCH TELEMETRY
CREATE TABLE IF NOT EXISTS public.wearable_syncs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    device_name TEXT,
    device_model TEXT,
    is_apple_watch BOOLEAN DEFAULT false,
    source TEXT DEFAULT 'apple_health',
    steps INTEGER DEFAULT 0,
    active_calories NUMERIC DEFAULT 0,
    resting_heart_rate NUMERIC,
    current_heart_rate NUMERIC,
    sleep_hours NUMERIC,
    hrv_ms NUMERIC,
    distance_km NUMERIC DEFAULT 0,
    date TEXT NOT NULL,
    synced_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. VERIFIED INDIAN & GLOBAL FOOD DIRECTORY (Shared Read-Only Catalog)
CREATE TABLE IF NOT EXISTS public.food_items (
    id BIGSERIAL PRIMARY KEY,
    food_name TEXT UNIQUE NOT NULL,
    brand TEXT,
    category TEXT DEFAULT 'general', -- regional_home, chain_qsr, fmcg, dairy, protein, beverage, staple
    default_unit TEXT DEFAULT 'serving',
    serving_unit TEXT DEFAULT 'serving',
    calories INTEGER NOT NULL DEFAULT 0,
    protein NUMERIC DEFAULT 0,
    carbs NUMERIC DEFAULT 0,
    fats NUMERIC DEFAULT 0,
    fibre NUMERIC DEFAULT 0,
    diet_tags TEXT[] DEFAULT ARRAY['veg'],
    is_verified BOOLEAN DEFAULT true,
    source TEXT DEFAULT 'wellora_curated',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. COMMUNITY & OCR-VERIFIED BARCODE DIRECTORY
CREATE TABLE IF NOT EXISTS public.community_barcodes (
    barcode TEXT PRIMARY KEY,
    food_name TEXT NOT NULL,
    brand TEXT DEFAULT 'Packaged Food',
    pack_unit TEXT DEFAULT 'pack',
    serving_unit TEXT DEFAULT '1 pack',
    pack_weight_g NUMERIC DEFAULT 100,
    pieces_per_pack INTEGER DEFAULT 1,
    piece_name TEXT DEFAULT 'servings',
    piece_singular TEXT DEFAULT 'serving',
    calories INTEGER NOT NULL DEFAULT 0,
    protein NUMERIC DEFAULT 0,
    carbs NUMERIC DEFAULT 0,
    fats NUMERIC DEFAULT 0,
    fibre NUMERIC DEFAULT 0,
    ocr_verified BOOLEAN DEFAULT false,
    submitted_by TEXT,
    confirmations INTEGER DEFAULT 1,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. INDEXES FOR LIGHTNING-FAST QUERIES
CREATE INDEX IF NOT EXISTS idx_meal_entries_user_date ON public.meal_entries(user_id, date);
CREATE INDEX IF NOT EXISTS idx_hydration_entries_user_date ON public.hydration_entries(user_id, date);
CREATE INDEX IF NOT EXISTS idx_weight_logs_user_date ON public.weight_logs(user_id, date);
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON public.user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_food_items_trgm ON public.food_items USING gin (food_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_food_items_category ON public.food_items(category);

-- 9. STRICT ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hydration_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weight_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wearable_syncs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_barcodes ENABLE ROW LEVEL SECURITY;

-- Drop legacy open policies
DROP POLICY IF EXISTS "Public access to users" ON public.users;
DROP POLICY IF EXISTS "Public access to user_profiles" ON public.user_profiles;
DROP POLICY IF EXISTS "Public access to meal_entries" ON public.meal_entries;
DROP POLICY IF EXISTS "Public access to hydration_entries" ON public.hydration_entries;
DROP POLICY IF EXISTS "Public access to weight_logs" ON public.weight_logs;
DROP POLICY IF EXISTS "Public access to wearable_syncs" ON public.wearable_syncs;

-- Strict per-user policies tied to Supabase Auth UID (works for Apple, Google, Phone OTP, Email, & Anonymous Auth)
DROP POLICY IF EXISTS "Users isolate own record" ON public.users;
CREATE POLICY "Users isolate own record" ON public.users
    FOR ALL USING (auth.uid()::TEXT = id) WITH CHECK (auth.uid()::TEXT = id);

DROP POLICY IF EXISTS "Users isolate own profile" ON public.user_profiles;
CREATE POLICY "Users isolate own profile" ON public.user_profiles
    FOR ALL USING (auth.uid()::TEXT = user_id) WITH CHECK (auth.uid()::TEXT = user_id);

DROP POLICY IF EXISTS "Users isolate own meals" ON public.meal_entries;
CREATE POLICY "Users isolate own meals" ON public.meal_entries
    FOR ALL USING (auth.uid()::TEXT = user_id) WITH CHECK (auth.uid()::TEXT = user_id);

DROP POLICY IF EXISTS "Users isolate own hydration" ON public.hydration_entries;
CREATE POLICY "Users isolate own hydration" ON public.hydration_entries
    FOR ALL USING (auth.uid()::TEXT = user_id) WITH CHECK (auth.uid()::TEXT = user_id);

DROP POLICY IF EXISTS "Users isolate own weights" ON public.weight_logs;
CREATE POLICY "Users isolate own weights" ON public.weight_logs
    FOR ALL USING (auth.uid()::TEXT = user_id) WITH CHECK (auth.uid()::TEXT = user_id);

DROP POLICY IF EXISTS "Users isolate own wearables" ON public.wearable_syncs;
CREATE POLICY "Users isolate own wearables" ON public.wearable_syncs
    FOR ALL USING (auth.uid()::TEXT = user_id) WITH CHECK (auth.uid()::TEXT = user_id);

-- Food catalog & community barcodes: publicly readable, authenticated users can contribute barcodes
DROP POLICY IF EXISTS "Anyone can read food catalog" ON public.food_items;
CREATE POLICY "Anyone can read food catalog" ON public.food_items
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Anyone can read community barcodes" ON public.community_barcodes;
CREATE POLICY "Anyone can read community barcodes" ON public.community_barcodes
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can contribute barcodes" ON public.community_barcodes;
CREATE POLICY "Authenticated users can contribute barcodes" ON public.community_barcodes
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated users can update barcodes" ON public.community_barcodes;
CREATE POLICY "Authenticated users can update barcodes" ON public.community_barcodes
    FOR UPDATE USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
