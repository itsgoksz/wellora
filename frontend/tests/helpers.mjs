// Bundles app modules for Node so the regression tests run the real code with no extra dependencies.
import { build } from 'rolldown';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(path.join(tmpdir(), 'wellora-tests-'));

// Browser-only collaborators are replaced with small stand-ins
const stubs = (cloud) => ({
  name: 'stubs',
  resolveId(id, importer) {
    if (!importer) return null; // the module being tested is always the real one
    if (/weightLossEngine|offlineStore|useAppleHealth/.test(id)) return '\0engine';
    if (/\/supabase$/.test(id)) return cloud ? '\0cloud' : '\0supabase';
    if (cloud && /\/api$/.test(id)) return '\0native';
    if (cloud && id === '@capacitor/core') return '\0capacitor';
    return null;
  },
  load(id) {
    if (id === '\0engine') return `export const getSavedWeightProfile=()=>({plan:{dailyCalorieTarget:2000,goalType:"lose_fat",macros:{proteinG:121}},goalType:"lose_fat"}),logWeightEntry=()=>{},getWeightHistory=()=>[],calculateWeightLossPlan=()=>null,ACTIVITY_LEVELS=[],getOfflineMeals=()=>[],getOfflineWater=()=>[],getLocalTodayDate=()=>"2026-12-10",saveBodyWeightToHealthKit=()=>{},activeBurnCredit=()=>0;`;
    if (id === '\0supabase') return 'export const supabase=null, lookupBarcodeInSupabase=async()=>null, submitBarcodeToSupabase=async(r)=>(globalThis.__shared??=[]).push(r)&&(globalThis.__shareResult??{ok:true,retry:false}), confirmBarcodeInSupabase=async()=>true, searchFoodItemsInSupabase=async()=>[], syncProfileToSupabase=async()=>null, syncWeightLogToSupabase=async()=>null, syncBodyMetricsToSupabase=async()=>null;';
    // one shared cloud for tests that act as several devices
    if (id === '\0cloud') return `const c=()=>globalThis.__cloud, copy=(x)=>structuredClone(x);
      export const supabase={auth:{getSession:async()=>({data:{session:{user:c().user}}}),updateUser:async({data})=>{Object.assign(c().user.user_metadata,data)}}};
      export const fetchArenaState=async()=>c().down?{ok:false,error:'offline'}:{ok:true,state:copy(c().arena)??null};
      export const saveArenaState=async(s)=>{c().arena=copy(s);c().saves=(c().saves||0)+1;return {ok:true}};
      export const syncWearableDayToSupabase=async(date,payload)=>{c().days[date]={date,payload:copy(payload),updated_at:new Date(c().clock=(c().clock||1.7e12)+1e6).toISOString()};return {ok:true}};
      export const fetchWearableDaysSince=async(since)=>({ok:true,rows:copy(Object.values(c().days).filter((r)=>!since||r.updated_at>since).sort((a,b)=>a.updated_at<b.updated_at?-1:1))});`;
    if (id === '\0native') return 'export const nativeWellora={getTodayWatchMetrics:async({date})=>globalThis.__health(date)};';
    if (id === '\0capacitor') return 'export const Capacitor={isNativePlatform:()=>Boolean(globalThis.__phone),getPlatform:()=>"ios"}, registerPlugin=()=>null;';
    return null;
  },
});

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window ??= { dispatchEvent() {}, addEventListener() {} };
globalThis.CustomEvent ??= class {};

export async function load(rel, { cloud = false } = {}) {
  const file = path.join(out, rel.replace(/[\\/]/g, '_') + '.mjs');
  await build({ input: path.join(root, rel), plugins: [stubs(cloud)], output: { file, format: 'esm' }, platform: 'node', logLevel: 'silent' });
  return import(pathToFileURL(file).href);
}
export const projectRoot = root;
