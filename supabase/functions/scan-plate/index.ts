// Supabase Edge Function: scan-plate
// Photo of a meal -> list of foods with estimated portions. The image is passed straight to the
// vision provider and is never stored or logged.
//
// Secrets (supabase secrets set ...):
//   PLATE_PROVIDER     "gemini" (default) or "claude"
//   PLATE_MODEL        optional model id override for the chosen provider
//   GEMINI_API_KEY     paid-tier key (the free tier may use prompts for training)
//   ANTHROPIC_API_KEY  for provider "claude"
//   FREE_DAILY_SCANS   optional, default 8
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are provided automatically.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { PLATE_PROMPT, extractJson, sanitizePlate, parseImagePayload } from './shared.mjs';
import { callVision } from '../_shared/vision.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // 1. Must be a signed-in user.
  const auth = req.headers.get('Authorization') ?? '';
  const url = Deno.env.get('SUPABASE_URL')!;
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await userClient.auth.getUser();
  const userId = u?.user?.id;
  if (!userId) return json({ error: 'not_signed_in' }, 401);

  // 2. Validate the image before spending a scan on it.
  let body: { image_base64?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const img = parseImagePayload(body.image_base64 ?? '');
  if (!img) return json({ error: 'bad_image' }, 400);

  // 3. Daily limit (counted first so parallel requests cannot slip past it; refunded on failure).
  const limit = Number(Deno.env.get('FREE_DAILY_SCANS') ?? '8') || 8;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: used, error: limErr } = await admin.rpc('consume_plate_scan', { p_user: userId, p_limit: limit });
  if (limErr) return json({ error: 'limit_check_failed' }, 500);
  const row = Array.isArray(used) ? used[0] : used;
  if (!row?.allowed) return json({ error: 'daily_limit', limit, remaining: 0 }, 429);

  // 4. Ask the vision model.
  try {
    const text = await callVision(PLATE_PROMPT, img);
    const plate = sanitizePlate(extractJson(text));
    if (!plate) throw new Error('unparseable');
    if (!plate.isFood) {
      await admin.rpc('refund_plate_scan', { p_user: userId });
      return json({ error: 'no_food', remaining: limit - row.used + 1 }, 422);
    }
    return json({ ...plate, remaining: Math.max(0, limit - row.used), limit });
  } catch (_e) {
    await admin.rpc('refund_plate_scan', { p_user: userId });
    return json({ error: 'scan_failed' }, 502);
  }
});
