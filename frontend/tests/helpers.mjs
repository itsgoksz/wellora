// Bundles app modules for Node so the regression tests run the real code with no extra dependencies.
import { build } from 'rolldown';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(path.join(tmpdir(), 'wellora-tests-'));

// Browser-only collaborators are replaced with small stand-ins
const stubs = {
  name: 'stubs',
  resolveId(id) {
    if (/weightLossEngine|offlineStore|useAppleHealth/.test(id)) return '\0engine';
    if (/\/supabase$/.test(id)) return '\0supabase';
    return null;
  },
  load(id) {
    if (id === '\0engine') return `export const getSavedWeightProfile=()=>({plan:{dailyCalorieTarget:2000,goalType:"lose_fat",macros:{proteinG:121}},goalType:"lose_fat"}),logWeightEntry=()=>{},getWeightHistory=()=>[],calculateWeightLossPlan=()=>null,ACTIVITY_LEVELS=[],getOfflineMeals=()=>[],getOfflineWater=()=>[],getLocalTodayDate=()=>"2026-12-10",saveBodyWeightToHealthKit=()=>{},activeBurnCredit=()=>0;`;
    if (id === '\0supabase') return 'export const supabase=null, lookupBarcodeInSupabase=async()=>null, submitBarcodeToSupabase=async(r)=>(globalThis.__shared??=[]).push(r)&&(globalThis.__shareResult??{ok:true,retry:false}), confirmBarcodeInSupabase=async()=>true;';
    return null;
  },
};

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window ??= { dispatchEvent() {}, addEventListener() {} };
globalThis.CustomEvent ??= class {};

export async function load(rel) {
  const file = path.join(out, rel.replace(/[\\/]/g, '_') + '.mjs');
  await build({ input: path.join(root, rel), plugins: [stubs], output: { file, format: 'esm' }, platform: 'node', logLevel: 'silent' });
  return import(pathToFileURL(file).href);
}
export const projectRoot = root;
