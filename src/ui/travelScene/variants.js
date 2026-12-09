// Roadmap 3 C7: travel-scene variety. A trip shows one "variant" of the journey: its own land
// (fields, desert, sea, mountains, river, city lights) and time of day (data/travel.json →
// scene.variants). Picked at random among the variants allowed for the trip's mode, never the
// same one as the previous trip on this device (remembered in localStorage).
//
//   const v = pickVariant(sceneCfg, mode, forcedId)   → the variant object, or null (no variants)
//   const S = sceneWithVariant(sceneCfg, v)           → the scene settings with the variant laid over

const LAST_KEY = 'breakingCity.travelScene.last';

function readLast() {
  try { return localStorage.getItem(LAST_KEY); } catch { return null; }
}

function writeLast(id) {
  try { localStorage.setItem(LAST_KEY, id); } catch { /* private mode: variety still random */ }
}

/**
 * @param {object} S  data/travel.json → scene
 * @param {string} mode  plane | heli | train | ship | car
 * @param {string|null} forced  ?tripScene=<id> (tools / the owner recording a video)
 */
export function pickVariant(S, mode, forced = null, random = Math.random) {
  const all = (S.variants || []).filter((v) => v && v.id && Array.isArray(v.biomes) && v.biomes.length);
  if (!all.length) return null;
  let v = forced ? all.find((x) => x.id === forced) : null;
  if (!v) {
    const forMode = all.filter((x) => !Array.isArray(x.modes) || x.modes.includes(mode));
    const pool = forMode.length ? forMode : all;
    const last = readLast();
    const fresh = pool.length > 1 ? pool.filter((x) => x.id !== last) : pool;
    v = fresh[Math.floor(random() * fresh.length) % fresh.length];
  }
  writeLast(v.id);
  return v;
}

/** The scene settings for one trip: the shared ones with the variant's sky, light and land laid over. */
export function sceneWithVariant(S, v) {
  if (!v) return { ...S, variant: null };
  return {
    ...S,
    sky: v.sky || S.sky,
    fog: v.fog || S.fog,
    sun: Array.isArray(v.sun) ? v.sun[0] : (v.sun || S.sun),
    sunStrength: Array.isArray(v.sun) ? v.sun[1] : 2.2,
    sunAt: v.sunAt || [-300, 400, -200],
    hemi: v.hemi || ['#cfe6ff', '#6b5a40', 1.6],
    night: !!v.night,
    stars: v.night ? (v.stars ?? 600) : 0,
    biomes: v.biomes,
    land: { ...S.land, ...(v.land || {}) },
    variant: v.id,
  };
}
