// Works out what is feeding the activity card: any watch, a health app, or this phone on its own.
// Apple Health and Android Health Connect both hide the watch behind a health store, so we look at which app wrote the
// data (Android) and at the device name the plugin reports, and fall back to a neutral label.

const WATCH_BRANDS = [
  { id: 'apple', label: 'Apple Watch', shape: 'square', accent: ['#ff9db0', '#f0386f'], pkg: [], name: /apple\s*watch/i },
  { id: 'pixel', label: 'Pixel Watch', shape: 'round', accent: ['#8ab4ff', '#4285f4'], pkg: [/google\.android\.apps\.wear/, /wearable\.app/], name: /pixel\s*watch/i },
  { id: 'fitbit', label: 'Fitbit', shape: 'square', accent: ['#6ee7e0', '#00b0b9'], pkg: [/fitbit/], name: /fitbit|charge\s*\d|versa|sense\s*\d|inspire/i },
  { id: 'samsung', label: 'Galaxy Watch', shape: 'round', accent: ['#9fb8ff', '#3b5bdb'], pkg: [/sec\.android\.app\.shealth/, /samsung/], name: /galaxy\s*watch|samsung/i },
  { id: 'garmin', label: 'Garmin', shape: 'round', accent: ['#8fd3ff', '#1e88e5'], pkg: [/garmin/], name: /garmin|forerunner|fenix|venu|vivo/i },
  { id: 'xiaomi', label: 'Redmi / Xiaomi', shape: 'square', accent: ['#ffb36b', '#ff6900'], pkg: [/xiaomi/, /mi\.health/, /miui/], name: /redmi|xiaomi|mi\s*(band|watch)|poco/i },
  { id: 'amazfit', label: 'Amazfit', shape: 'round', accent: ['#ffd36b', '#f5a000'], pkg: [/huami/, /zepp/], name: /amazfit|zepp/i },
  { id: 'huawei', label: 'Huawei', shape: 'round', accent: ['#ff8a8a', '#e53935'], pkg: [/huawei/], name: /huawei|honor/i },
  { id: 'oneplus', label: 'OnePlus Watch', shape: 'round', accent: ['#ff8a8a', '#eb0028'], pkg: [/oneplus|heytap|oppo/], name: /oneplus|oppo/i },
  { id: 'whoop', label: 'WHOOP', shape: 'band', accent: ['#9be7a8', '#2fb457'], pkg: [/whoop/], name: /whoop/i },
  { id: 'oura', label: 'Oura Ring', shape: 'round', accent: ['#d8c9ff', '#8e6bf2'], pkg: [/oura/], name: /oura/i },
  { id: 'polar', label: 'Polar', shape: 'round', accent: ['#ff9d9d', '#d6001c'], pkg: [/polar/], name: /polar/i },
  { id: 'withings', label: 'Withings', shape: 'round', accent: ['#c9d6e8', '#6b86ad'], pkg: [/withings/], name: /withings/i },
  { id: 'wearos', label: 'Wear OS watch', shape: 'round', accent: ['#8ab4ff', '#4285f4'], pkg: [], name: /wear\s*os|ticwatch|fossil|mobvoi|noise|boat|titan|fire-?boltt/i },
];

// Health apps that are not a watch themselves: show them as the source, with a neutral watch.
const HEALTH_APPS = [
  { re: /google\.android\.apps\.fitness/, label: 'Google Fit' },
  { re: /sec\.android\.app\.shealth/, label: 'Samsung Health' },
  { re: /xiaomi\.wearable|mi\.health/, label: 'Mi Fitness' },
  { re: /huawei\.health/, label: 'Huawei Health' },
  { re: /garmin/, label: 'Garmin Connect' },
  { re: /fitbit/, label: 'Fitbit' },
];

const GENERIC = { id: 'watch', label: 'Smartwatch', shape: 'round', accent: ['#c3a8ff', '#7a52f0'] };
const PHONE = { id: 'phone', label: 'This phone', shape: 'phone', accent: ['#a6f08f', '#34c25a'] };

/**
 * Returns { id, label, shape, accent, kind: 'watch' | 'phone', via }.
 * `via` is the health store name shown in the sync line ("HealthKit", "Health Connect", "phone sensors").
 */
export function resolveDevice(wearable, platform = 'web') {
  const m = wearable?.metrics || {};
  const source = String(wearable?.source || m.source || '').toLowerCase();
  const name = `${wearable?.device_name || ''} ${wearable?.device_model || ''}`;
  const pkgs = (m.origin_packages || wearable?.origin_packages || []).join(' ').toLowerCase();

  const via = source === 'phone_pedometer' ? 'phone sensors' : source === 'health_connect' ? 'Health Connect' : (platform === 'android' ? 'Health Connect' : 'HealthKit');

  if (source === 'phone_pedometer') return { ...PHONE, kind: 'phone', via };
  if (wearable?.is_apple_watch || m.is_apple_watch) return { ...WATCH_BRANDS[0], kind: 'watch', via };

  for (const b of WATCH_BRANDS) {
    if (b.name.test(name) || b.pkg.some((re) => re.test(pkgs))) return { ...b, kind: 'watch', via };
  }
  const app = HEALTH_APPS.find((a) => a.re.test(pkgs));
  if (app) return { ...GENERIC, label: app.label, kind: 'watch', via };

  // An iPhone or Android phone feeding its own step count (no watch involved).
  if (/iphone|ipad|phone|pixel\s*\d|galaxy\s*[sazm]\d|oneplus\s*\d/i.test(name)) return { ...PHONE, kind: 'phone', via };
  if (wearable?.is_connected) return { ...GENERIC, label: platform === 'android' ? 'Health Connect' : 'Apple Health', kind: 'watch', via };
  return { ...GENERIC, label: 'Smartwatch', kind: 'none', via };
}

/** Brands shown in the "works with" strip while nothing is connected. */
export const SUPPORTED_LABELS = ['Apple Watch', 'Pixel Watch', 'Galaxy Watch', 'Fitbit', 'Garmin', 'Redmi / Mi', 'Amazfit', 'Wear OS'];
