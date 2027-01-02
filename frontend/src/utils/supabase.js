import { isDeleted } from './tombstones';
import { createClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { nativeWellora } from './api';

const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://dbulhabmluyrbrvljucc.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable_mtdqpCsoJoJBa3ZqSz5IiQ_XjZ39un0';

const DEVICE_USER_ID_KEY = 'wellora_device_user_id';
const CACHED_AUTH_UID_KEY = 'wellora_auth_uid';

// ── Password reset: the link in the email opens the app (or the website) with "type=recovery" after the # ──
let resetLink = null; // null | 'ready' | 'expired'
const resetListeners = new Set();
const setResetLink = (next) => { resetLink = next; resetListeners.forEach((f) => f()); };
export const passwordResetState = () => resetLink;
export const onPasswordReset = (f) => { resetListeners.add(f); return () => resetListeners.delete(f); };
export const closePasswordReset = () => setResetLink(null);

/** What a sign-in link says about a password reset. An expired link comes back with only an error. */
export function readResetLink(url) {
  const after = new URLSearchParams(String(url || '').split('#')[1] || '');
  if (after.get('type') === 'recovery' && after.get('access_token')) return 'ready';
  return after.get('error_code') === 'otp_expired' ? 'expired' : null;
}
// read before the client below clears it from the address bar
if (typeof window !== 'undefined' && window.location?.hash) resetLink = readResetLink(window.location.href);

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

/**
 * Generates or retrieves a unique per-device fallback ID when no cloud session exists.
 * Never returns a shared hardcoded '1'.
 */
export function getOrCreateDeviceUserId() {
  if (typeof window === 'undefined') return 'device_ssr';
  try {
    let existing = localStorage.getItem(DEVICE_USER_ID_KEY);
    if (!existing) {
      const uuid = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      existing = `guest_${uuid}`;
      localStorage.setItem(DEVICE_USER_ID_KEY, existing);
    }
    return existing;
  } catch {
    return 'guest_local';
  }
}

export function setCachedAuthUserId(uid) {
  if (typeof window === 'undefined') return;
  try {
    if (uid) localStorage.setItem(CACHED_AUTH_UID_KEY, String(uid));
    else localStorage.removeItem(CACHED_AUTH_UID_KEY);
  } catch {}
}

/**
 * Returns the active user's Supabase Auth UUID (if signed in) or unique per-device guest ID.
 */
export function getActiveUserId(explicitUserId) {
  if (explicitUserId) return String(explicitUserId);
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(CACHED_AUTH_UID_KEY);
      if (cached) return cached;
    } catch {}
  }
  return getOrCreateDeviceUserId();
}

/**
 * Checks whether the current user has an active Supabase Auth JWT (required for RLS-protected writes).
 */
async function hasActiveSupabaseAuth() {
  if (!supabase) return false;
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data?.session?.user?.id;
    if (uid) {
      setCachedAuthUserId(uid);
      return true;
    }
  } catch {}
  return false;
}

// ============================================================================
// AUTHENTICATION HELPERS (Apple, Google, Phone OTP +91, Email, Guest)
// ============================================================================

export async function getCurrentSession() {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    if (data?.session?.user?.id) {
      setCachedAuthUserId(data.session.user.id);
    }
    return data?.session || null;
  } catch {
    return null;
  }
}

let deepLinkListenerAttached = false;

async function handleAuthCallbackUrl(url) {
  if (!supabase || !url || !url.includes('auth-callback')) return;
  try {
    const parsed = new URL(url);
    const reset = readResetLink(url);
    const code = parsed.searchParams.get('code');
    if (code) {
      await supabase.auth.exchangeCodeForSession(code);
      return;
    }
    const hash = parsed.hash ? parsed.hash.replace(/^#/, '') : '';
    if (hash) {
      const hashParams = new URLSearchParams(hash);
      const access_token = hashParams.get('access_token');
      const refresh_token = hashParams.get('refresh_token');
      if (access_token && refresh_token) {
        const { error } = await supabase.auth.setSession({ access_token, refresh_token });
        if (reset) setResetLink(error ? 'expired' : 'ready');
      } else if (reset) {
        setResetLink(reset);
      }
    }
  } catch {}
}

function initNativeAuthDeepLink() {
  if (deepLinkListenerAttached) return;
  if (typeof Capacitor === 'undefined' || !Capacitor.isNativePlatform?.()) return;
  deepLinkListenerAttached = true;
  try {
    CapApp.addListener('appUrlOpen', ({ url }) => {
      handleAuthCallbackUrl(url);
    });
    CapApp.getLaunchUrl().then((res) => {
      if (res?.url) handleAuthCallbackUrl(res.url);
    }).catch(() => {});
  } catch {}
}

export function subscribeAuthState(callback) {
  if (!supabase) return () => {};
  initNativeAuthDeepLink();
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    setCachedAuthUserId(session?.user?.id || null);
    if (session?.user) {
      upsertUserRecord(session.user).catch(() => {});
    }
    callback(session);
  });
  return () => data?.subscription?.unsubscribe?.();
}

export async function upsertUserRecord(user) {
  if (!supabase || !user?.id) return;
  try {
    await supabase.from('users').upsert({
      id: user.id,
      email: user.email || null,
      name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Wellora Member'
    }, { onConflict: 'id' });
  } catch {}
}

const authReturnUrl = () => (Capacitor.isNativePlatform?.() ? 'app.wellora.ios://auth-callback' : `${window.location.origin}/dashboard`);

const resetError = (error) => {
  if (!error) return null;
  if (error.status === 429 || /rate limit|security purposes/i.test(error.message || '')) return 'Too many tries. Wait a few minutes, then try again.';
  if (/fetch|network/i.test(error.message || '')) return 'No connection. Check your internet and try again.';
  if (error.code === 'same_password' || /should be different/i.test(error.message || '')) return 'That is your current password. Choose a different one.';
  if (error.code === 'weak_password') return error.message;
  if (/session/i.test(error.message || '')) return 'This link has expired. Ask for a new one.';
  return 'That did not work. Try again in a moment.';
};

/** Emails a link for choosing a new password. Says nothing about whether the address has an account. */
export async function sendPasswordReset(email) {
  if (!supabase) return { ok: false, error: 'Sign-in is not set up.' };
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: authReturnUrl() });
    return { ok: !error, error: resetError(error) };
  } catch (err) { return { ok: false, error: resetError(err) }; }
}

/** Saves the new password, then signs out every other device. */
export async function saveNewPassword(password) {
  if (!supabase) return { ok: false, error: 'Sign-in is not set up.' };
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, error: resetError(error) };
    await supabase.auth.signOut({ scope: 'others' }).catch(() => {});
    return { ok: true };
  } catch (err) { return { ok: false, error: resetError(err) }; }
}

export async function signInWithOAuthProvider(provider) {
  if (!supabase) return { error: new Error('Cloud sync is not configured.') };
  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform?.();
  const isIos = isNative && Capacitor.getPlatform?.() === 'ios';

  // Native iOS Sign in with Apple (ASAuthorizationAppleIDProvider -> Supabase signInWithIdToken)
  if (provider === 'apple' && isIos && nativeWellora?.signInWithApple) {
    try {
      const appleRes = await nativeWellora.signInWithApple();
      if (!appleRes?.identityToken) {
        return { error: new Error('Apple Sign-In did not return an identity token.') };
      }
      const res = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: appleRes.identityToken,
      });
      if (res.data?.user?.id) {
        setCachedAuthUserId(res.data.user.id);
        await upsertUserRecord(res.data.user);
      }
      return res;
    } catch (err) {
      return { error: err instanceof Error ? err : new Error(String(err?.message || err)) };
    }
  }

  const redirectTo = authReturnUrl();
  return supabase.auth.signInWithOAuth({
    provider, // 'apple' | 'google'
    options: { redirectTo }
  });
}

export function normalizeIndianPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  return `+${digits}`;
}

export async function sendPhoneOtp(rawPhone) {
  if (!supabase) return { error: new Error('Supabase not configured') };
  const phone = normalizeIndianPhone(rawPhone);
  return supabase.auth.signInWithOtp({ phone });
}

export async function verifyPhoneOtp(rawPhone, token) {
  if (!supabase) return { error: new Error('Supabase not configured') };
  const phone = normalizeIndianPhone(rawPhone);
  const res = await supabase.auth.verifyOtp({ phone, token: token.trim(), type: 'sms' });
  if (res.data?.user?.id) {
    setCachedAuthUserId(res.data.user.id);
    await upsertUserRecord(res.data.user);
  }
  return res;
}

export async function signInWithEmail(email, password) {
  if (!supabase) return { error: new Error('Supabase not configured') };
  const res = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (res.data?.user?.id) {
    setCachedAuthUserId(res.data.user.id);
    await upsertUserRecord(res.data.user);
  }
  return res;
}

export async function signUpWithEmail(email, password, name = '') {
  if (!supabase) return { error: new Error('Supabase not configured') };
  const res = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { full_name: name.trim() || email.split('@')[0] } }
  });
  if (res.data?.user?.id) {
    setCachedAuthUserId(res.data.user.id);
    await upsertUserRecord(res.data.user);
  }
  return res;
}

export async function ensureGuestSession() {
  if (supabase) {
    try {
      const existing = await getCurrentSession();
      if (existing) return { user: existing.user, isAnonymous: existing.user?.is_anonymous };
      const { data, error } = await supabase.auth.signInAnonymously();
      if (!error && data?.user?.id) {
        setCachedAuthUserId(data.user.id);
        await upsertUserRecord(data.user);
        return { user: data.user, isAnonymous: true };
      }
    } catch {}
  }
  const deviceId = getOrCreateDeviceUserId();
  return { user: { id: deviceId, is_anonymous: true }, isAnonymous: true };
}

export async function signOutUser() {
  setCachedAuthUserId(null);
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {}
}

// ============================================================================
// USER-SCOPED CLOUD DATA SYNC (RLS-Compliant)
// ============================================================================

export async function syncMealToSupabase(meal, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return null;
  if (isDeleted(meal.id)) return 'rejected';
  const userId = getActiveUserId(explicitUserId);
  try {
    const payload = {
      id: String(meal.id),
      user_id: userId,
      meal_name: meal.meal_name,
      meal_type: meal.meal_type || 'snack',
      calories: Math.round(meal.calories || 0),
      protein: Math.round((meal.protein || 0) * 10) / 10,
      carbs: Math.round((meal.carbs || 0) * 10) / 10,
      fats: Math.round((meal.fats || 0) * 10) / 10,
      fibre: Math.round((meal.fibre || 0) * 10) / 10,
      items: meal.items || [],
      date: meal.date,
      created_at: meal.created_at || new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('meal_entries')
      .upsert(payload, { onConflict: 'id' })
      .select();

    if (error) {
      if (error.code !== 'PGRST205') {
        console.warn('[Supabase] Meal sync warning:', error.message);
      }
      // 42501 = row-level security refusal (the id belongs to another account): retrying can never succeed
      return error.code === '42501' ? 'rejected' : null;
    }
    if (isDeleted(payload.id)) {
      // deleted while this upload was in flight: take it back out
      await supabase.from('meal_entries').delete().eq('id', payload.id).eq('user_id', userId);
    }
    return data;
  } catch (err) {
    console.warn('[Supabase] Meal sync error:', err);
    return null;
  }
}

export async function deleteMealFromSupabase(mealId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return;
  const userId = getActiveUserId();
  try {
    const { error } = await supabase
      .from('meal_entries')
      .delete()
      .eq('id', String(mealId))
      .eq('user_id', userId);
    if (error && error.code !== 'PGRST205') {
      console.warn('[Supabase] Delete meal warning:', error.message);
    }
  } catch (err) {
    console.warn('[Supabase] Delete meal error:', err);
  }
}

export async function syncWaterToSupabase(entry, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return null;
  if (isDeleted(entry.id)) return 'rejected';
  const userId = getActiveUserId(explicitUserId);
  try {
    const payload = {
      id: String(entry.id),
      user_id: userId,
      volume_ml: Math.round(entry.volume_ml || 0),
      beverage_type: entry.beverage_type || 'water',
      date: entry.date,
      created_at: entry.timestamp || new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('hydration_entries')
      .upsert(payload, { onConflict: 'id' })
      .select();

    if (error) {
      if (error.code !== 'PGRST205') {
        console.warn('[Supabase] Water sync warning:', error.message);
      }
      return error.code === '42501' ? 'rejected' : null;
    }
    if (isDeleted(payload.id)) {
      await supabase.from('hydration_entries').delete().eq('id', payload.id).eq('user_id', userId);
    }
    return data;
  } catch (err) {
    console.warn('[Supabase] Water sync error:', err);
    return null;
  }
}

export async function deleteWaterFromSupabase(waterId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return;
  const userId = getActiveUserId();
  try {
    const { error } = await supabase
      .from('hydration_entries')
      .delete()
      .eq('id', String(waterId))
      .eq('user_id', userId);
    if (error && error.code !== 'PGRST205') {
      console.warn('[Supabase] Delete water warning:', error.message);
    }
  } catch (err) {
    console.warn('[Supabase] Delete water error:', err);
  }
}

export async function syncWeightLogToSupabase(weightLog, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return null;
  const userId = getActiveUserId(explicitUserId);
  try {
    const payload = {
      id: String(weightLog.id || `weight_${Date.now()}`),
      user_id: userId,
      weight_kg: Number(weightLog.weight_kg),
      date: weightLog.date,
      created_at: weightLog.created_at || new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('weight_logs')
      .upsert(payload, { onConflict: 'id' })
      .select();

    if (error) {
      if (error.code !== 'PGRST205') {
        console.warn('[Supabase] Weight log sync warning:', error.message);
      }
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[Supabase] Weight log sync error:', err);
    return null;
  }
}

export async function syncProfileToSupabase(profile, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return null;
  const userId = getActiveUserId(explicitUserId);
  try {
    const payload = {
      user_id: userId,
      gender: profile.gender || 'male',
      age: Number(profile.age || 28),
      height_cm: Number(profile.height_cm || 175),
      current_weight_kg: Number(profile.current_weight_kg || 80),
      starting_weight_kg: Number(profile.starting_weight_kg || profile.current_weight_kg || 80),
      target_weight_kg: Number(profile.target_weight_kg || 72),
      activity_level: profile.activity_level || 'moderate',
      weekly_pace_kg: Number(profile.weekly_pace_kg || 0.5),
      goal_type: profile.goal_type || 'lose_fat',
      diet_preference: profile.diet_preference || 'omnivore',
      onboarding_completed: Boolean(profile.onboarding_completed ?? true),
      bmr: Number(profile.bmr || 1759),
      tdee: Number(profile.tdee || 2726),
      daily_calorie_target: Number(profile.daily_calorie_target || 2176),
      daily_protein_target: Number(profile.daily_protein_target || 144),
      daily_carbs_target: Number(profile.daily_carbs_target || 265),
      daily_fats_target: Number(profile.daily_fats_target || 60),
      daily_fibre_target: Number(profile.daily_fibre_target || 30),
      daily_water_target_ml: Number(profile.daily_water_target_ml || 2800),
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase
      .from('user_profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select();

    if (error) {
      if (error.code !== 'PGRST205') {
        console.warn('[Supabase] Profile sync warning:', error.message);
      }
      return null;
    }
    return data;
  } catch (err) {
    console.warn('[Supabase] Profile sync error:', err);
    return null;
  }
}

/** Body fat, lean mass and calibrated maintenance offset ride in the user's auth metadata (no table column needed). */
export async function syncBodyMetricsToSupabase(metrics) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return null;
  try {
    const { error } = await supabase.auth.updateUser({ data: { wellora_body: metrics } });
    return error ? null : metrics;
  } catch {
    return null;
  }
}

export async function fetchProfileFromSupabase(explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return null;
  const userId = getActiveUserId(explicitUserId);
  try {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Rows the user has not deleted. A row that was deleted but is still in the cloud (this read overtook the delete, or the
 * phone was offline at the time) is hidden and deleted again.
 */
function withoutDeleted(rows, remove) {
  return (rows || []).filter((r) => {
    if (!isDeleted(r.id)) return true;
    remove(r.id).catch(() => {});
    return false;
  });
}

export async function fetchMealsFromSupabase(dateStr, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return [];
  const userId = getActiveUserId(explicitUserId);
  try {
    const { data, error } = await supabase
      .from('meal_entries')
      .select('*')
      .eq('user_id', userId)
      .eq('date', dateStr)
      .order('created_at', { ascending: false });

    if (error) return [];
    return withoutDeleted(data, deleteMealFromSupabase);
  } catch {
    return [];
  }
}

export async function fetchWaterFromSupabase(dateStr, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return [];
  const userId = getActiveUserId(explicitUserId);
  try {
    const { data, error } = await supabase
      .from('hydration_entries')
      .select('*')
      .eq('user_id', userId)
      .eq('date', dateStr)
      .order('created_at', { ascending: false });

    if (error) return [];
    return withoutDeleted(data, deleteWaterFromSupabase);
  } catch {
    return [];
  }
}

export async function fetchRecentMealsFromSupabase(days = 14, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return [];
  const userId = getActiveUserId(explicitUserId);
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startStr = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;

    const { data, error } = await supabase
      .from('meal_entries')
      .select('*')
      .eq('user_id', userId)
      .gte('date', startStr)
      .order('created_at', { ascending: false });

    if (error) return [];
    return withoutDeleted(data, deleteMealFromSupabase);
  } catch {
    return [];
  }
}

export async function fetchRecentWaterFromSupabase(days = 14, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return [];
  const userId = getActiveUserId(explicitUserId);
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const startStr = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;

    const { data, error } = await supabase
      .from('hydration_entries')
      .select('*')
      .eq('user_id', userId)
      .gte('date', startStr)
      .order('created_at', { ascending: false });

    if (error) return [];
    return withoutDeleted(data, deleteWaterFromSupabase);
  } catch {
    return [];
  }
}

// ============================================================================
// SHARED CLOUD FOOD DIRECTORY & COMMUNITY BARCODE FLYWHEEL
// ============================================================================

export async function searchFoodItemsInSupabase(query = '', limit = 30) {
  if (!supabase) return [];
  // strip LIKE wildcards/escapes so user text can't change the pattern
  const q = query.trim().replace(/[%_\\]/g, ' ').trim();
  const mapRow = (row) => ({
    food_name: row.food_name,
    brand: row.brand || undefined,
    category: row.category || 'general',
    serving_unit: row.serving_unit || 'serving',
    calories: Math.round(Number(row.calories || 0)),
    protein: Number(row.protein || 0),
    carbs: Number(row.carbs || 0),
    fats: Number(row.fats || 0),
    fibre: Number(row.fibre || 0),
    is_verified: Boolean(row.is_verified),
    barcode: row.barcode || undefined,
    source: row.source === 'openfoodfacts' ? 'openfoodfacts' : row.source === 'official_chain' ? 'official_chain' : 'supabase'
  });
  try {
    // Preferred: ranked server-side search (supabase/food_items_search.sql)
    if (q) {
      const rpc = await supabase.rpc('search_food_items', { q, lim: limit });
      if (!rpc.error && Array.isArray(rpc.data)) return rpc.data.map(mapRow);
    }
  } catch {}
  try {
    let builder = supabase
      .from('food_items')
      .select('food_name, brand, category, serving_unit, calories, protein, carbs, fats, fibre, is_verified, source')
      .limit(limit);

    if (q) {
      builder = builder.or(`food_name.ilike.%${q}%,brand.ilike.%${q}%`);
    }

    const { data, error } = await builder;
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      food_name: row.food_name,
      brand: row.brand || undefined,
      category: row.category || 'general',
      serving_unit: row.serving_unit || 'serving',
      calories: Math.round(Number(row.calories || 0)),
      protein: Number(row.protein || 0),
      carbs: Number(row.carbs || 0),
      fats: Number(row.fats || 0),
      fibre: Number(row.fibre || 0),
      is_verified: Boolean(row.is_verified),
      source: row.source === 'official_chain' ? 'official_chain' : 'supabase'
    }));
  } catch {
    return [];
  }
}

export async function lookupBarcodeInSupabase(barcode) {
  if (!supabase || !barcode) return null;
  try {
    const { data, error } = await supabase
      .from('community_barcodes')
      .select('*')
      .eq('barcode', String(barcode).trim())
      .maybeSingle();

    if (error || !data || Number(data.calories || 0) <= 0) return null;
    return {
      barcode: data.barcode,
      food_name: data.food_name,
      brand: data.brand || 'Packaged Food',
      pack_unit: data.pack_unit || 'pack',
      serving_unit: data.serving_unit || '1 pack',
      pack_weight_g: Number(data.pack_weight_g) > 0 ? Number(data.pack_weight_g) : undefined,
      weight_source: Number(data.pack_weight_g) > 0 ? 'label' : undefined,
      pieces_per_pack: Number(data.pieces_per_pack) > 0 ? Number(data.pieces_per_pack) : undefined,
      piece_name: data.piece_name || undefined,
      piece_singular: data.piece_singular || undefined,
      calories: Math.round(Number(data.calories || 0)),
      protein: Number(data.protein || 0),
      carbs: Number(data.carbs || 0),
      fats: Number(data.fats || 0),
      fibre: Number(data.fibre || 0),
      ocr_verified: Boolean(data.ocr_verified),
      confirmations: Number(data.confirmations || 1),
      added_by_me: Boolean(data.submitted_by) && data.submitted_by === getActiveUserId(),
      source: 'supabase_community'
    };
  } catch {
    return null;
  }
}

/**
 * Adds a confirmed label to the shared barcode table. `row` comes from sharedRow() in labelEntry.js.
 * Returns { ok, retry }: retry means it was not sent (offline, signed out) and should be tried again later.
 */
export async function submitBarcodeToSupabase(row) {
  if (!row?.barcode || !(Number(row.calories) > 0)) return { ok: false, retry: false };
  if (!supabase) return { ok: false, retry: false };
  if (!(await hasActiveSupabaseAuth())) return { ok: false, retry: true };
  try {
    const { error, status } = await supabase
      .from('community_barcodes')
      .upsert({ ...row, submitted_by: getActiveUserId(), updated_at: new Date().toISOString() }, { onConflict: 'barcode' });
    if (!error) return { ok: true, retry: false };
    return { ok: false, retry: !status || status === 401 || status >= 500 }; // 403/409/400: refused, trying again will not help
  } catch {
    return { ok: false, retry: true };
  }
}

/** "Matches my pack". Needs supabase/label_checks.sql; until that is run it quietly does nothing. */
export async function confirmBarcodeInSupabase(barcode) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return false;
  try {
    const { error } = await supabase.rpc('confirm_barcode', { p_barcode: String(barcode).trim() });
    return !error;
  } catch {
    return false;
  }
}

// ============================================================================
// APPLE WATCH DAILY SNAPSHOTS (table: wearable_days — see supabase/wearable_days.sql)
// ============================================================================

/** Upsert one day's watch payload. Returns { ok, missingTable, error }. */
export async function syncWearableDayToSupabase(date, payload, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return { ok: false, error: 'not_signed_in' };
  const userId = getActiveUserId(explicitUserId);
  try {
    const { error } = await supabase
      .from('wearable_days')
      .upsert({ user_id: userId, date, payload, updated_at: new Date().toISOString() }, { onConflict: 'user_id,date' });
    if (error) {
      console.warn('[Supabase] Wearable sync error:', error.code, error.message);
      return { ok: false, missingTable: error.code === 'PGRST205' || error.code === '42P01', error: error.message };
    }
    return { ok: true };
  } catch (err) {
    console.warn('[Supabase] Wearable sync exception:', err);
    return { ok: false, error: err?.message || String(err) };
  }
}

/** Fetch one day's watch payload, or null. */
export async function fetchWearableDayFromSupabase(date, explicitUserId) {
  if (!supabase || !(await hasActiveSupabaseAuth())) return null;
  const userId = getActiveUserId(explicitUserId);
  try {
    const { data, error } = await supabase
      .from('wearable_days')
      .select('payload, updated_at')
      .eq('user_id', userId)
      .eq('date', date)
      .maybeSingle();
    if (error || !data) return null;
    return data.payload || null;
  } catch {
    return null;
  }
}

/** Days uploaded since `since` (all of them without it), oldest first. */
export async function fetchWearableDaysSince(since, userId) {
  try {
    const rows = [];
    for (let from = 0; ; from += 200) {
      let q = supabase.from('wearable_days').select('date, payload, updated_at').eq('user_id', userId).neq('date', ARENA_ROW);
      if (since) q = q.gt('updated_at', since);
      const { data, error } = await q.order('updated_at').order('date').range(from, from + 199);
      if (error) return { ok: false, rows: [] };
      rows.push(...data);
      if (data.length < 200) return { ok: true, rows };
    }
  } catch {
    return { ok: false, rows: [] };
  }
}

// Arena's workouts, plan and treats live in one row of the same table, under a name no date can have. They used to sit in
// the account's metadata, which is copied into every sign-in token and would have grown too large for one.
const ARENA_ROW = 'arena';

/** { ok, state }. A failed read is never mistaken for an empty one, or the cloud copy would be overwritten. */
export async function fetchArenaState(userId) {
  try {
    const { data, error } = await supabase.from('wearable_days').select('payload').eq('user_id', userId).eq('date', ARENA_ROW).maybeSingle();
    if (error) return { ok: false, error: error.message };
    return { ok: true, state: data?.payload || null };
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export const saveArenaState = (state, userId) => syncWearableDayToSupabase(ARENA_ROW, state, userId);

/** Permanently deletes the signed-in user's cloud data and auth account (needs supabase/delete_account.sql). */
export async function deleteMyAccount() {
  if (!supabase) return { ok: true };
  const { error } = await supabase.rpc('delete_my_account');
  if (error) return { ok: false, error: error.message };
  await signOutUser();
  return { ok: true };
}

/** Adds an email to the Pro waitlist (table: supabase/pro_waitlist.sql). Only says ok when the server has it. */
export async function joinProWaitlist(email, source) {
  if (!supabase) return { ok: false };
  try {
    const { data } = await supabase.auth.getSession();
    const { error } = await supabase.from('pro_waitlist')
      .insert({ email: email.trim().toLowerCase(), source, user_id: data?.session?.user?.id || null });
    return { ok: !error || error.code === '23505' }; // 23505: already on the list
  } catch {
    return { ok: false };
  }
}

export async function signedInEmail() {
  try { return (await supabase?.auth.getSession())?.data?.session?.user?.email || ''; } catch { return ''; }
}
