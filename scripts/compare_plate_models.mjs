#!/usr/bin/env node
// Compare vision models on your own plate photos.
//   GEMINI_API_KEY=... ANTHROPIC_API_KEY=... node scripts/compare_plate_models.mjs ./plates
// Put photos (jpg/png/webp) in the folder. Optionally add expected.json next to them:
//   { "thali1.jpg": { "kcal": 650, "items": ["chapati","dal","rice"] } }
// Optional: GEMINI_MODEL, CLAUDE_MODEL. Writes plate_compare_results.json + prints a table.
import fs from 'node:fs';
import path from 'node:path';
import { PLATE_PROMPT, extractJson, sanitizePlate } from '../supabase/functions/scan-plate/shared.mjs';

const dir = process.argv[2];
if (!dir) { console.error('usage: node scripts/compare_plate_models.mjs <folder>'); process.exit(1); }
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-5-5';
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

async function gemini(mime, data) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PLATE_PROMPT }, { inline_data: { mime_type: mime, data } }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json', maxOutputTokens: 1500 },
    }),
  });
  if (!r.ok) throw new Error(`gemini ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return { text: j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '', usage: j.usageMetadata };
}
async function claude(mime, data) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: CLAUDE_MODEL, max_tokens: 1500, temperature: 0.2,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: mime, data } },
        { type: 'text', text: PLATE_PROMPT },
      ] }],
    }),
  });
  if (!r.ok) throw new Error(`claude ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return { text: j.content?.map((b) => b.text || '').join('') || '', usage: j.usage };
}

const engines = [];
if (process.env.GEMINI_API_KEY) engines.push(['gemini', gemini]);
if (process.env.ANTHROPIC_API_KEY) engines.push(['claude', claude]);
if (!engines.length) { console.error('Set GEMINI_API_KEY and/or ANTHROPIC_API_KEY'); process.exit(1); }

const expectedPath = path.join(dir, 'expected.json');
const expected = fs.existsSync(expectedPath) ? JSON.parse(fs.readFileSync(expectedPath, 'utf8')) : {};
const files = fs.readdirSync(dir).filter((f) => MIME[path.extname(f).toLowerCase()]).sort();
const kcalOf = (p) => Math.round(p.items.reduce((s, i) => s + i.cal * i.qty, 0));
const results = [];

for (const f of files) {
  const data = fs.readFileSync(path.join(dir, f)).toString('base64');
  const mime = MIME[path.extname(f).toLowerCase()];
  for (const [name, fn] of engines) {
    const t0 = Date.now();
    try {
      const { text, usage } = await fn(mime, data);
      const plate = sanitizePlate(extractJson(text));
      if (!plate) throw new Error('unparseable reply');
      const want = expected[f]?.kcal;
      const kcal = kcalOf(plate);
      results.push({ file: f, engine: name, ms: Date.now() - t0, kcal, want, errPct: want ? Math.round((Math.abs(kcal - want) / want) * 100) : null,
        items: plate.items.map((i) => `${i.qty} ${i.name}`), usage });
    } catch (e) {
      results.push({ file: f, engine: name, ms: Date.now() - t0, error: String(e.message || e) });
    }
  }
}
fs.writeFileSync('plate_compare_results.json', JSON.stringify(results, null, 2));

console.log('\nfile'.padEnd(22) + 'engine'.padEnd(9) + 'kcal'.padEnd(7) + 'actual'.padEnd(8) + 'err%'.padEnd(6) + 'ms'.padEnd(7) + 'items');
for (const r of results) {
  console.log(r.file.slice(0, 20).padEnd(22) + r.engine.padEnd(9) + String(r.kcal ?? '-').padEnd(7) + String(r.want ?? '-').padEnd(8) +
    String(r.errPct ?? '-').padEnd(6) + String(r.ms).padEnd(7) + (r.error ? `ERROR ${r.error}` : r.items.join('; ')));
}
for (const [name] of engines) {
  const ok = results.filter((r) => r.engine === name && !r.error);
  const withErr = ok.filter((r) => r.errPct !== null);
  const avgMs = ok.length ? Math.round(ok.reduce((s, r) => s + r.ms, 0) / ok.length) : 0;
  const avgErr = withErr.length ? Math.round(withErr.reduce((s, r) => s + r.errPct, 0) / withErr.length) : 'n/a';
  console.log(`\n${name}: ${ok.length}/${files.length} ok, avg ${avgMs} ms, avg kcal error ${avgErr}%`);
}
console.log('\nToken usage per call is in plate_compare_results.json (use it with each provider\'s current price list).');
