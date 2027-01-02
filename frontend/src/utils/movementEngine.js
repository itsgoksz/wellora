import { getLocalTodayDate } from './offlineStore';
import { getSavedWeightProfile } from './weightLossEngine';
import { treatBalance } from './treatMath';
import { gymSessionsOn, normaliseSessions, stampChanges } from './arenaState.js';

const MOVEMENT_STORAGE_KEY = 'wellora_movement_arena_v1';

// Dynamic Treat Catalog (filterable by diet preference & extendable from 3,400+ Food DB)
export const DEFAULT_TREAT_CATALOG = [
  { id: 'filter_coffee', name: 'Filter Coffee', emoji: '☕️', kcal: 110, protein: 3, carbs: 14, fats: 4, fibre: 0, diet: 'all', category: 'Sip' },
  { id: 'pani_puri', name: 'Pani Puri (6 pcs)', emoji: '🫖', kcal: 210, protein: 5, carbs: 32, fats: 7, fibre: 3, diet: 'veg', category: 'Street' },
  { id: 'masala_dosa', name: 'Crispy Masala Dosa', emoji: '🥞', kcal: 340, protein: 7, carbs: 48, fats: 13, fibre: 4, diet: 'veg', category: 'South' },
  { id: 'samosa', name: 'Punjabi Samosa (1 pc)', emoji: '🥟', kcal: 240, protein: 4, carbs: 26, fats: 13, fibre: 2, diet: 'veg', category: 'Snack' },
  { id: 'gulab_jamun', name: 'Warm Gulab Jamun', emoji: '🍯', kcal: 175, protein: 2.5, carbs: 28, fats: 6, fibre: 0.5, diet: 'veg', category: 'Sweet' },
  { id: 'dark_choc', name: '70% Dark Chocolate (2 sq)', emoji: '🍫', kcal: 115, protein: 2, carbs: 9, fats: 8, fibre: 2.5, diet: 'vegan', category: 'Sweet' },
  { id: 'cold_coffee', name: 'Iced Cold Coffee', emoji: '🧋', kcal: 165, protein: 4, carbs: 24, fats: 5, fibre: 0, diet: 'veg', category: 'Sip' },
  { id: 'chicken_biryani', name: 'Hyderabadi Chicken Biryani', emoji: '🍲', kcal: 480, protein: 26, carbs: 52, fats: 18, fibre: 3, diet: 'non_veg', category: 'Feast' },
  { id: 'paneer_tikka', name: 'Smoky Paneer Tikka (4 pcs)', emoji: '🧀', kcal: 280, protein: 18, carbs: 8, fats: 19, fibre: 1.5, diet: 'veg', category: 'Grill' },
  { id: 'egg_roll', name: 'Kolkata Egg Kathi Roll', emoji: '🌯', kcal: 360, protein: 14, carbs: 42, fats: 15, fibre: 2.5, diet: 'eggetarian', category: 'Street' },
  { id: 'mango_lassi', name: 'Aamras / Mango Lassi', emoji: '🥭', kcal: 220, protein: 5, carbs: 38, fats: 5, fibre: 1, diet: 'veg', category: 'Sip' },
  { id: 'jain_pav_bhaji', name: 'Jain Butter Pav Bhaji', emoji: '🥘', kcal: 390, protein: 9, carbs: 54, fats: 15, fibre: 5, diet: 'jain', category: 'Street' },
];

// City-Unique Parks, Lakes, Promenades & Hill Trails across India
export const CITY_TRAIL_CATALOG = {
  bengaluru: {
    city: 'Bengaluru',
    state: 'Karnataka',
    lat: 12.9716,
    lon: 77.5946,
    routes: [
      {
        id: 'blr_cubbon',
        name: 'Cubbon Park Canopy Trail',
        area: 'Central Bengaluru',
        totalKm: 5.0,
        elevationM: 45,
        terrain: 'Shaded Tree Loop',
        accent: ['#10b981', '#06b6d4'],
        landmarks: [
          { km: 0.0, title: 'Hudson Circle Gate', note: 'Under century-old rain trees as morning mist lifts.' },
          { km: 1.6, title: 'State Central Library', note: 'Red heritage facade — cadence settles into steady Zone 2.' },
          { km: 3.3, title: 'Bamboo Grove Curve', note: 'Cool canopy air drops perceived effort sharply.' },
          { km: 5.0, title: 'Vidhana Soudha Vista', note: '5 km conquered. Worth an iced pour-over or filter kaapi.' },
        ],
      },
      {
        id: 'blr_lalbagh',
        name: 'Lalbagh Botanical Loop',
        area: 'South Bengaluru',
        totalKm: 3.4,
        elevationM: 38,
        terrain: 'Lake & Rock Ridge',
        accent: ['#34d399', '#a3e635'],
        landmarks: [
          { km: 0.0, title: 'Glass House Avenue', note: 'Gentle warm-up past botanical palms.' },
          { km: 1.2, title: 'Lalbagh Lake Bund', note: 'Flat waterside stretch built for rhythmic breathing.' },
          { km: 2.3, title: 'Kempegowda Tower Rock', note: 'Short incline wakes up glutes and calves.' },
          { km: 3.4, title: 'West Gate Finish', note: 'Full botanical circuit locked in.' },
        ],
      },
      {
        id: 'blr_sankey',
        name: 'Sankey Tank Promenade',
        area: 'Malleswaram / Sadashivanagar',
        totalKm: 2.2,
        elevationM: 18,
        terrain: 'Waterfront Track',
        accent: ['#06b6d4', '#38bdf8'],
        landmarks: [
          { km: 0.0, title: 'Sadashivanagar Jetty', note: 'Smooth paved loop ideal for brisk evening walks.' },
          { km: 1.1, title: 'North Bridge Crossing', note: 'Cool breeze off the tank keeps HR steady.' },
          { km: 2.2, title: 'Malleswaram Gate', note: 'Quick 2.2 km loop banked.' },
        ],
      },
      {
        id: 'blr_nandi',
        name: 'Nandi Hills Dawn Ascent',
        area: 'Chikkaballapur Road',
        totalKm: 12.0,
        elevationM: 580,
        terrain: '40 Hairpin Bends',
        accent: ['#8b5cf6', '#38bdf8'],
        landmarks: [
          { km: 0.0, title: 'Foothills Checkpost', note: 'Use outdoor distance or treadmill incline to climb.' },
          { km: 4.5, title: 'Mist Switchback 16', note: 'Sustained leg drive — aerobic threshold unlocked.' },
          { km: 8.5, title: 'Cloudline Ridge', note: 'Above the fog deck — major VO2 stimulus.' },
          { km: 12.0, title: 'Tipu’s Drop Summit', note: '580m vertical conquered above Bengaluru.' },
        ],
      },
    ],
  },
  mumbai: {
    city: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.076,
    lon: 72.8777,
    routes: [
      {
        id: 'bom_marine',
        name: 'Marine Drive Promenade',
        area: 'South Mumbai',
        totalKm: 3.6,
        elevationM: 10,
        terrain: 'Coastal Boulevard',
        accent: ['#f97316', '#ec4899'],
        landmarks: [
          { km: 0.0, title: 'Nariman Point Bend', note: 'Sea spray & golden hour pace along the Queen’s Necklace.' },
          { km: 1.3, title: 'Air India Curve', note: 'Ocean breeze keeps core temp cool.' },
          { km: 2.5, title: 'Princess Street Flyover', note: 'Final kilometer kick along the tetrapods.' },
          { km: 3.6, title: 'Girgaon Chowpatty Finish', note: 'Full seafront loop completed.' },
        ],
      },
      {
        id: 'bom_worli',
        name: 'Worli Sea Face Run',
        area: 'Worli',
        totalKm: 3.5,
        elevationM: 14,
        terrain: 'Sea Link Promenade',
        accent: ['#06b6d4', '#818cf8'],
        landmarks: [
          { km: 0.0, title: 'Worli Fort Approach', note: 'Wide walkway facing Bandra–Worli Sea Link.' },
          { km: 1.8, title: 'Sea Link Viewpoint', note: 'Peak twilight stride with zero traffic stops.' },
          { km: 3.5, title: 'Haji Ali Junction', note: '3.5 km coastal endurance banked.' },
        ],
      },
      {
        id: 'bom_sgnp',
        name: 'SGNP Kanheri Forest Trail',
        area: 'Borivali',
        totalKm: 7.5,
        elevationM: 210,
        terrain: 'Forest Road',
        accent: ['#10b981', '#059669'],
        landmarks: [
          { km: 0.0, title: 'Borivali Park Gate', note: 'Stepping inside Mumbai’s green lung.' },
          { km: 3.8, title: 'Stream Crossing', note: 'Gradual climb under dense forest canopy.' },
          { km: 7.5, title: 'Kanheri Caves Ridge', note: '7.5 km jungle run & hill ascent unlocked.' },
        ],
      },
    ],
  },
  delhi: {
    city: 'Delhi NCR',
    state: 'Delhi',
    lat: 28.6139,
    lon: 77.209,
    routes: [
      {
        id: 'del_lodhi',
        name: 'Lodhi Garden Heritage Loop',
        area: 'Lodhi Estate',
        totalKm: 2.8,
        elevationM: 16,
        terrain: 'Soft Mud & Paved Track',
        accent: ['#10b981', '#2dd4bf'],
        landmarks: [
          { km: 0.0, title: 'Bara Gumbad Path', note: '15th-century domes framed by morning palms.' },
          { km: 1.4, title: 'Athpula Bridge', note: 'Quiet pond crossing — effortless nasal cadence.' },
          { km: 2.8, title: 'Sikandar Lodi Tomb', note: 'Heritage loop completed.' },
        ],
      },
      {
        id: 'del_kartavya',
        name: 'Kartavya Path Boulevard',
        area: 'India Gate',
        totalKm: 3.4,
        elevationM: 12,
        terrain: 'Grand Axial Track',
        accent: ['#f59e0b', '#f97316'],
        landmarks: [
          { km: 0.0, title: 'India Gate Canopy', note: 'Wide uninterrupted red-sandstone promenade.' },
          { km: 1.7, title: 'Janpath Lawn', note: 'Locked into crisp negative splits.' },
          { km: 3.4, title: 'Vijay Chowk Crest', note: 'Full ceremonial stretch finished.' },
        ],
      },
      {
        id: 'del_aravalli',
        name: 'Aravalli Biodiversity Ridge',
        area: 'Gurugram / Vasant Vihar',
        totalKm: 6.2,
        elevationM: 140,
        terrain: 'Rocky Trail',
        accent: ['#a855f7', '#06b6d4'],
        landmarks: [
          { km: 0.0, title: 'Ridge Trailhead', note: 'Rolling terrain far from city noise.' },
          { km: 3.1, title: 'Quarry Overlook', note: 'Elevated skyline view + solid calorie burn.' },
          { km: 6.2, title: 'Forest Exit Gate', note: '6.2 km trail run completed.' },
        ],
      },
    ],
  },
  hyderabad: {
    city: 'Hyderabad',
    state: 'Telangana',
    lat: 17.385,
    lon: 78.4867,
    routes: [
      {
        id: 'hyd_kbr',
        name: 'KBR National Park Outer Loop',
        area: 'Jubilee Hills',
        totalKm: 5.0,
        elevationM: 65,
        terrain: 'Rolling Urban Forest',
        accent: ['#10b981', '#14b8a6'],
        landmarks: [
          { km: 0.0, title: 'Jubilee Gate', note: 'Gentle rollers under thick Hyderabad foliage.' },
          { km: 2.5, title: 'Banjara Ridge', note: 'Short climbs that challenge calves cleanly.' },
          { km: 5.0, title: 'Main Gate Finish', note: 'Classic 5 km Hyderabad circuit banked.' },
        ],
      },
      {
        id: 'hyd_necklace',
        name: 'Necklace Road Lakefront',
        area: 'Hussain Sagar',
        totalKm: 4.8,
        elevationM: 15,
        terrain: 'Lakeside Boulevard',
        accent: ['#38bdf8', '#818cf8'],
        landmarks: [
          { km: 0.0, title: 'People’s Plaza', note: 'Wide waterfront track built for evening tempo.' },
          { km: 2.4, title: 'Sanjeevaiah Park Edge', note: 'Cool breeze across Hussain Sagar.' },
          { km: 4.8, title: 'Tank Bund Finish', note: 'Lakeside stretch complete.' },
        ],
      },
    ],
  },
  chennai: {
    city: 'Chennai',
    state: 'Tamil Nadu',
    lat: 13.0827,
    lon: 80.2707,
    routes: [
      {
        id: 'chn_marina',
        name: 'Marina Beach Promenade',
        area: 'Triplicane',
        totalKm: 4.5,
        elevationM: 8,
        terrain: 'Oceanfront Track',
        accent: ['#06b6d4', '#f97316'],
        landmarks: [
          { km: 0.0, title: 'Lighthouse End', note: 'Bay of Bengal sunrise breeze at zero incline.' },
          { km: 2.3, title: 'Vivekanandar Illam', note: 'Rhythmic coastal stride along the service lane.' },
          { km: 4.5, title: 'Napier Bridge Bend', note: 'Full Marina stretch unlocked.' },
        ],
      },
      {
        id: 'chn_besant',
        name: 'Elliot’s Beach Besant Stretch',
        area: 'Besant Nagar',
        totalKm: 2.4,
        elevationM: 6,
        terrain: 'Promenade Loop',
        accent: ['#34d399', '#38bdf8'],
        landmarks: [
          { km: 0.0, title: 'Schmidt Memorial', note: 'Crisp ocean breeze and clean pedestrian zone.' },
          { km: 2.4, title: 'Velankanni Shore Loop', note: 'Post-workout coastal cool-down locked.' },
        ],
      },
    ],
  },
  pune: {
    city: 'Pune',
    state: 'Maharashtra',
    lat: 18.5204,
    lon: 73.8567,
    routes: [
      {
        id: 'pnq_vetal',
        name: 'Vetal Tekdi Dawn Climb',
        area: 'Law College Road',
        totalKm: 4.2,
        elevationM: 165,
        terrain: 'Hill Trail',
        accent: ['#a855f7', '#ec4899'],
        landmarks: [
          { km: 0.0, title: 'ARAI Foothill Gate', note: 'Classic Pune morning ascent starts here.' },
          { km: 2.1, title: 'Vetal Quarry Rim', note: 'Heart rate climbs cleanly into Zone 3.' },
          { km: 4.2, title: 'Tekdi Summit Flag', note: 'Panoramic Pune skyline earned.' },
        ],
      },
      {
        id: 'pnq_kp',
        name: 'Koregaon Park Canopy Lanes',
        area: 'KP Lanes 5–7',
        totalKm: 3.0,
        elevationM: 15,
        terrain: 'Shaded Tree Streets',
        accent: ['#10b981', '#06b6d4'],
        landmarks: [
          { km: 0.0, title: 'Osho Teerth Park', note: 'Tranquil shaded avenue run.' },
          { km: 3.0, title: 'South Main Road Loop', note: '3 km clean aerobic loop done.' },
        ],
      },
    ],
  },
  kolkata: {
    city: 'Kolkata',
    state: 'West Bengal',
    lat: 22.5726,
    lon: 88.3639,
    routes: [
      {
        id: 'ccu_sarobar',
        name: 'Rabindra Sarobar Lake Loop',
        area: 'Southern Avenue',
        totalKm: 4.2,
        elevationM: 10,
        terrain: 'Park & Lakefront',
        accent: ['#10b981', '#38bdf8'],
        landmarks: [
          { km: 0.0, title: 'Rowing Club Stretch', note: 'Kolkata’s favourite tree-lined morning track.' },
          { km: 2.1, title: 'Lake Island Bridge', note: 'Smooth rhythmic stride by the water.' },
          { km: 4.2, title: 'Safari Park End', note: 'Full Sarobar loop finished.' },
        ],
      },
      {
        id: 'ccu_maidan',
        name: 'Maidan Victoria Promenade',
        area: 'Esplanade',
        totalKm: 3.8,
        elevationM: 8,
        terrain: 'Open Green Boulevard',
        accent: ['#f59e0b', '#10b981'],
        landmarks: [
          { km: 0.0, title: 'Victoria North Gate', note: 'Wide open lawns and marble silhouette.' },
          { km: 3.8, title: 'Red Road Finish', note: '3.8 km heritage circuit complete.' },
        ],
      },
    ],
  },
};

export const INDIAN_ROUTES = Object.values(CITY_TRAIL_CATALOG).flatMap((c) => c.routes);

// Revamped Gym Splits matching Indian strength programs
export const GYM_SPLIT_OPTIONS = [
  { key: 'chest_bicep', label: 'Chest & Bicep' },
  { key: 'back_tricep', label: 'Back & Tricep' },
  { key: 'chest_tricep', label: 'Chest & Tricep' },
  { key: 'back_bicep', label: 'Back & Bicep' },
  { key: 'legs_shoulders', label: 'Legs & Shoulders' },
  { key: 'push', label: 'Push' },
  { key: 'pull', label: 'Pull' },
  { key: 'legs', label: 'Legs' },
  { key: 'shoulders', label: 'Shoulders' },
  { key: 'arms', label: 'Arms' },
  { key: 'core', label: 'Core' },
  { key: 'full_body', label: 'Full Body' },
  { key: 'cardio_hiit', label: 'Cardio / HIIT' },
];

export function getEffortMeta(score) {
  const n = Math.max(1, Math.min(10, Number(score) || 7));
  if (n <= 3) return { score: n, label: 'Easy', color: '#38bdf8', tint: 'rgba(56,189,248,0.16)' };
  if (n <= 6) return { score: n, label: 'Moderate', color: '#10b981', tint: 'rgba(16,185,129,0.16)' };
  if (n <= 8) return { score: n, label: 'Hard', color: '#c084fc', tint: 'rgba(192,132,252,0.18)' };
  return { score: n, label: 'All Out', color: '#fb7185', tint: 'rgba(251,113,133,0.18)' };
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestCityKey(lat, lon) {
  let bestKey = 'bengaluru';
  let bestDist = Infinity;
  for (const [key, cityObj] of Object.entries(CITY_TRAIL_CATALOG)) {
    const d = haversineKm(lat, lon, cityObj.lat, cityObj.lon);
    if (d < bestDist) {
      bestDist = d;
      bestKey = key;
    }
  }
  return { cityKey: bestKey, distanceKm: Math.round(bestDist) };
}

export async function detectCityFromBrowserLocation() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Location is unavailable on this device.');
  }

  const position = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 9000,
      maximumAge: 300000,
    });
  });

  // Matched on the phone against our own city list: the coordinates are never sent anywhere or saved.
  const { latitude, longitude } = position.coords;
  const { cityKey } = findNearestCityKey(latitude, longitude);
  const { city, state } = CITY_TRAIL_CATALOG[cityKey];
  return { cityKey, displayLabel: `${city}, ${state}` };
}

function createDefaultState() {
  const profile = getSavedWeightProfile();
  const diet = profile?.dietPreference || 'veg';
  const defaultFavorites =
    diet === 'non_veg'
      ? ['chicken_biryani', 'filter_coffee', 'pani_puri']
      : diet === 'eggetarian'
        ? ['egg_roll', 'filter_coffee', 'gulab_jamun']
        : diet === 'vegan'
          ? ['dark_choc', 'pani_puri', 'masala_dosa']
          : diet === 'jain'
            ? ['jain_pav_bhaji', 'mango_lassi', 'dark_choc']
            : ['pani_puri', 'filter_coffee', 'gulab_jamun'];

  return {
    stateVersion: 2,
    customTreats: [],
    favoriteTreatIds: defaultFavorites,
    selectedTreatId: defaultFavorites[0],
    claimedByDate: {},
    shatapavaliByDate: {},
    cityKey: 'bengaluru',
    locationLabel: null,
    activeRouteId: 'blr_cubbon',
    routeDistanceById: {},
    syncedWatchDistByDate: {},
    gymSessionsByDate: {},
    streak: {
      count: 0,
      shields: 0,
      maxShields: 3,
      lastActiveDate: null,
      shieldProtectedDates: [],
    },
  };
}

function getRealQualifiedDates() {
  const qualified = new Set();
  if (typeof window === 'undefined') return qualified;

  // Streak ONLY counts days with a logged meal OR logged hydration entry
  try {
    const rawMeals = localStorage.getItem('wellora_offline_meals');
    if (rawMeals) {
      const meals = JSON.parse(rawMeals);
      if (Array.isArray(meals)) {
        meals.forEach((m) => {
          const d = m?.date || (m?.created_at ? (() => { const d = new Date(m.created_at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })() : null);
          if (d) qualified.add(d);
        });
      }
    }
  } catch {}

  try {
    const rawWater = localStorage.getItem('wellora_offline_water');
    if (rawWater) {
      const water = JSON.parse(rawWater);
      if (Array.isArray(water)) {
        water.forEach((w) => {
          const d = w?.date || (w?.timestamp ? (() => { const d = new Date(w.timestamp); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })() : null);
          if (d && (w.volume_ml || 0) > 0) qualified.add(d);
        });
      }
    }
  } catch {}

  return qualified;
}

export function unlinkClaimedTreatByMealId(mealId) {
  if (!mealId) return;
  const state = loadMovementState();
  let changed = false;
  const nextClaimed = { ...(state.claimedByDate || {}) };
  for (const [dateKey, list] of Object.entries(nextClaimed)) {
    if (!Array.isArray(list)) continue;
    const filtered = list.filter((item) => String(item.mealId) !== String(mealId));
    if (filtered.length !== list.length) {
      nextClaimed[dateKey] = filtered;
      changed = true;
    }
  }
  if (changed) {
    saveMovementState({ ...state, claimedByDate: nextClaimed });
  }
}

export function recomputeRealStreak(state) {
  const qualified = getRealQualifiedDates(state);
  const todayStr = getLocalTodayDate();
  const todayDate = new Date(`${todayStr}T00:00:00`);

  let count = 0;
  let lastActiveDate = null;
  let offset = qualified.has(todayStr) ? 0 : 1;

  for (; offset < 365; offset++) {
    const d = new Date(todayDate);
    d.setDate(d.getDate() - offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (qualified.has(key)) {
      if (!lastActiveDate) lastActiveDate = key;
      count += 1;
    } else {
      break;
    }
  }

  return {
    count,
    shields: Math.min(3, Math.floor(count / 3)),
    maxShields: 3,
    lastActiveDate,
    shieldProtectedDates: state?.streak?.shieldProtectedDates || [],
  };
}

export function loadMovementState() {
  if (typeof window === 'undefined') return createDefaultState();
  try {
    const raw = localStorage.getItem(MOVEMENT_STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultState();
      fresh.streak = recomputeRealStreak(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    const isLegacyV1 = !parsed.stateVersion || parsed.stateVersion < 2;
    const merged = {
      ...def,
      ...normaliseSessions(parsed),
      stateVersion: 2,
      routeDistanceById: isLegacyV1 ? {} : { ...(parsed.routeDistanceById || {}) },
    };
    merged.streak = recomputeRealStreak(merged);
    if (isLegacyV1) {
      localStorage.setItem(MOVEMENT_STORAGE_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch {
    return createDefaultState();
  }
}

export const defaultMovementState = createDefaultState;

export function saveMovementState(nextState) {
  if (typeof window === 'undefined') return nextState;
  try {
    // compared with the state a first read gives, so an untouched default is never marked as the user's choice
    const stamped = stampChanges(loadMovementState(), nextState);
    localStorage.setItem(MOVEMENT_STORAGE_KEY, JSON.stringify(stamped));
    window.dispatchEvent(new CustomEvent('wellora:movement-updated'));
    window.dispatchEvent(new CustomEvent('wellora:syncMovementCloud'));
    return stamped;
  } catch {}
  return nextState;
}

/** Stores a copy merged with the cloud as it is, without marking anything as changed here. */
export function replaceMovementState(state) {
  const next = { ...createDefaultState(), ...state, stateVersion: 2 };
  next.streak = recomputeRealStreak(next);
  try {
    localStorage.setItem(MOVEMENT_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('wellora:movement-updated'));
  } catch { /* storage blocked: the cloud copy is kept */ }
}

export function getAllAvailableTreats(state) {
  const custom = Array.isArray(state?.customTreats) ? state.customTreats : [];
  return [...custom, ...DEFAULT_TREAT_CATALOG];
}

export function getUserPreferredTreats(state) {
  const all = getAllAvailableTreats(state);
  const favIds = Array.isArray(state?.favoriteTreatIds) && state.favoriteTreatIds.length > 0
    ? state.favoriteTreatIds
    : ['pani_puri', 'filter_coffee', 'gulab_jamun'];
  const favs = favIds.map((id) => all.find((t) => t.id === id)).filter(Boolean);
  return favs.length > 0 ? favs : all.slice(0, 3);
}

export function getCityRoutes(cityKey = 'bengaluru') {
  return (CITY_TRAIL_CATALOG[cityKey] || CITY_TRAIL_CATALOG.bengaluru).routes;
}

export function syncWearableIntoMovement({ dateStr = getLocalTodayDate(), wearableMetrics, nutritionData }) {
  const state = loadMovementState();
  let changed = false;

  const watchDist = Number(wearableMetrics?.distance_km || 0);
  const prevSyncedDist = Number(state.syncedWatchDistByDate?.[dateStr] || 0);
  if (watchDist > prevSyncedDist + 0.01) {
    const delta = Number((watchDist - prevSyncedDist).toFixed(2));
    const cityRoutes = getCityRoutes(state.cityKey);
    const route = cityRoutes.find((r) => r.id === state.activeRouteId) || cityRoutes[0];
    const currentDist = Number(state.routeDistanceById?.[route.id] || 0);
    state.routeDistanceById = {
      ...state.routeDistanceById,
      [route.id]: Math.min(route.totalKm, Number((currentDist + delta).toFixed(2))),
    };
    state.syncedWatchDistByDate = {
      ...state.syncedWatchDistByDate,
      [dateStr]: watchDist,
    };
    changed = true;
  }

  const realStreak = recomputeRealStreak(state);
  if (
    realStreak.count !== state.streak?.count ||
    realStreak.shields !== state.streak?.shields ||
    realStreak.lastActiveDate !== state.streak?.lastActiveDate
  ) {
    state.streak = realStreak;
    changed = true;
  }

  if (changed) saveMovementState(state);
  return state;
}

export function computeTreatBank({ state, dateStr = getLocalTodayDate(), wearableMetrics, eatenKcal = 0, goalKcal = 0 }) {
  const activeBurn = Math.round(Number(wearableMetrics?.active_calories || 0));
  let phoneSteps = 0;
  try { phoneSteps = JSON.parse(localStorage.getItem(`wellora_phone_steps_${dateStr}`))?.steps || 0; } catch { /* none */ }
  // Steps from a watch / Health sync, or this phone's own counter, whichever is higher
  const steps = Math.max(Math.round(Number(wearableMetrics?.steps || 0)), Math.round(phoneSteps));
  const stepEquivalentKcal = activeBurn > 0 ? 0 : Math.round(steps * 0.04);

  const walks = state?.shatapavaliByDate?.[dateStr] || {};
  const walkBonus = (walks.lunch?.done ? (walks.lunch.bonusKcal || 85) : 0)
    + (walks.dinner?.done ? (walks.dinner.bonusKcal || 85) : 0);

  const logged = gymSessionsOn(state, dateStr);
  // a workout the watch recorded is already inside its active calories
  const watched = logged.some((s) => s.fromWatch) || (wearableMetrics?.workouts || []).length > 0;
  const gymBonus = watched ? 0 : logged.reduce((a, s) => a + (s.kcal || 280), 0);

  const totalEarnedKcal = activeBurn + stepEquivalentKcal + walkBonus + gymBonus;
  const claimedList = state?.claimedByDate?.[dateStr] || [];
  const claimedKcal = claimedList.reduce((sum, item) => sum + (Number(item.kcal) || 0), 0);
  const balance = treatBalance({ earned: totalEarnedKcal, claimed: claimedKcal, eaten: eatenKcal, goal: goalKcal });

  return {
    totalEarnedKcal,
    claimedKcal,
    ...balance,
    claimedList,
  };
}

const LIFTING = /strength|weight|cross|functional|core|^workout$/i;
export const workoutId = (w) => w?.start_time || w?.id || w?.label || null;

/** The watch workout a logged one came from. Older versions did not store the link, but copied its exact numbers. */
export function watchWorkoutOf(session, workouts = []) {
  if (session.watchId) return workouts.find((w) => workoutId(w) === session.watchId) || null;
  if (!session.fromWatch) return null;
  return workouts.find((w) => LIFTING.test(w.label || '') && session.kcal > 0 && Math.round(w.active_kcal || 0) === Math.round(session.kcal)) || null;
}

/** How hard it was: what the user chose here, or the watch's rating when they left that alone, even if it changes later. */
export function sessionEffort(session, workout) {
  const own = session.effortScore || workout?.effort_score || 7;
  return workout?.effort_score && session.watchEffort === own ? workout.effort_score : own;
}

/**
 * The day's gym log: what was logged, and which watch workouts still need the user to say what they trained.
 * A run says it all by itself; "Traditional Strength Training" does not.
 */
export function gymDayLog({ state, dateStr = getLocalTodayDate(), wearableMetrics }) {
  const sessions = gymSessionsOn(state, dateStr);
  const workouts = Array.isArray(wearableMetrics?.workouts) ? wearableMetrics.workouts : [];
  const lifting = workouts.filter((w) => LIFTING.test(w.label || '') && !sessions.some((s) => s.watchId && s.watchId === workoutId(w)));
  // a workout typed in before the watch had synced is most likely the same one
  const unlinked = sessions.filter((s) => !s.watchId).length;
  const untagged = lifting.slice(unlinked);
  return { sessions, workouts, untagged, status: untagged.length ? 'detected' : sessions.length ? 'tagged' : 'empty' };
}

/** A workout ready to store. Numbers come from the watch when it saw the workout, otherwise from what was typed. */
export function buildGymSession({ keys, effort, pr = '', minutes, kcal, hr, watch = null, watchEffort = watch?.effort_score, editing = null, startedAt = null, now = new Date() }) {
  const meta = getEffortMeta(effort);
  const chosen = GYM_SPLIT_OPTIONS.filter((s) => keys.includes(s.key));
  const whole = (v) => (Number(v) > 0 ? Math.round(Number(v)) : null);
  const mins = whole(minutes);
  const numbers = watch
    ? { durationMin: whole(watch.duration_min || watch.duration_sec / 60), kcal: whole(watch.active_kcal), kcalEstimated: false, avgHr: whole(watch.avg_hr), fromWatch: true, watchId: workoutId(watch) }
    : editing?.fromWatch
      ? {}
      // left blank, the calories are an estimate and are always shown as one
      : { durationMin: mins, kcal: whole(kcal) || Math.round((mins || 45) * (3 + meta.score * 0.5)), kcalEstimated: !whole(kcal), avgHr: whole(hr), fromWatch: false };
  return {
    at: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    startAt: startedAt ? new Date(startedAt).toISOString() : null,
    ...editing,
    id: editing?.id || `gym_${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    keys: chosen.map((s) => s.key), focusKey: chosen[0]?.key || null, focus: chosen.map((s) => s.label).join(' + '),
    effortScore: meta.score, effortLabel: meta.label, effortColor: meta.color, prText: pr.trim() || null, watchEffort: watchEffort || null,
    ...numbers,
  };
}
