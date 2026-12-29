// Supabase Edge Function: read-label
// Backup for on-device label OCR. Only called when the phone could not read a nutrition table.
// Copies printed numbers only (no estimating). The photo is passed through and never stored or logged.
// Secrets: see _shared/vision.ts. Optional: LABEL_DAILY_SCANS (default 10).
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { LABEL_PROMPT, extractJson, sanitizeLabel, parseImagePayload } from './shared.mjs';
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

  const url = Deno.env.get('SUPABASE_URL')!;
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: u } = await userClient.auth.getUser();
  const userId = u?.user?.id;
  if (!userId) return json({ error: 'not_signed_in' }, 401);

  let body: { image_base64?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const img = parseImagePayload(body.image_base64 ?? '');
  if (!img) return json({ error: 'bad_image' }, 400);

  const limit = Number(Deno.env.get('LABEL_DAILY_SCANS') ?? '10') || 10;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: used, error: limErr } = await admin.rpc('consume_cloud_scan', { p_user: userId, p_kind: 'label', p_limit: limit });
  if (limErr) return json({ error: 'limit_check_failed' }, 500);
  const row = Array.isArray(used) ? used[0] : used;
  if (!row?.allowed) return json({ error: 'daily_limit', limit, remaining: 0 }, 429);

  try {
    const label = sanitizeLabel(extractJson(await callVision(LABEL_PROMPT, img)));
    if (!label) {
      await admin.rpc('refund_cloud_scan', { p_user: userId, p_kind: 'label' });
      return json({ error: 'no_label' }, 422);
    }
    return json({ ...label, remaining: Math.max(0, limit - row.used) });
  } catch (_e) {
    await admin.rpc('refund_cloud_scan', { p_user: userId, p_kind: 'label' });
    return json({ error: 'scan_failed' }, 502);
  }
});
