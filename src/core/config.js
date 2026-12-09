// Loads the tunable-number files from /data (economy, world, districts, ui, ...).
// Game code reads them with:  config.get('economy').startCash
//
// NOTE: *content* (lessons, posters, ...) is NOT loaded here. Content always goes through
// src/content/ContentService.js so it can later come from a Google Sheet.
//
// To add a new data file: put data/<name>.json in place and add <name> to FILES below.

import { log } from './debug.js';

const FILES = [
  'game', 'ui', 'strings', 'features', 'economy', 'world', 'districts',
  'quality', 'controls', 'player', 'camera', 'assets', 'links', 'outfits', 'pedestrians', 'vehicles', 'traffic', 'landmarks', 'posterSlots', 'graphics', 'heroBuildings', 'shops', 'combat', 'police', 'weapons',
  'audio', 'dayNight', 'weather', 'radio', 'profile', 'signboards',
  'pwa', 'performance',
  'sheet', 'accounts', 'healthPacks', 'mapView',
  'street', 'streaming', 'terrain',
  'hotels', 'menu',
  'people', 'animals',
  'transit', 'boats',
  'army', 'physics',
  'helicopters',
  'planes', 'airport', // Roadmap 2 S10
  'interiors', // Roadmap 2 S11
  'kitBuildings', // Roadmap 2 G2
  'ground', // Roadmap 2 G3
  'effects', // Roadmap 2 G4
  'villa',
  'fire', // 2026-12-04: buildings catch fire (src/features/buildingFire/)
  'testing',
  'cities', 'travel', // Roadmap 3 (C1, C2)
  'streetExtras', // Roadmap 3 C5: subway entrances + street steam (a city turns them on)
];

const store = new Map();

/**
 * Roadmap 3 C5: lay a city's patch over a shared data object (returns a new object; the
 * shared one is not changed). Plain objects merge key by key, everything else (lists,
 * numbers, text) replaces; a null value deletes the key. Keys starting with "_" (comments)
 * are merged like the rest.
 */
export function mergePatch(base, patch) {
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!isObj(base) || !isObj(patch)) return patch;
  const out = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = isObj(v) && isObj(out[k]) ? mergePatch(out[k], v) : v;
  }
  return out;
}

async function fetchJson(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

export const config = {
  /**
   * Load every data file. Relative paths keep this working on GitHub Pages sub-paths.
   * @param {(done:number,total:number)=>void} onProgress
   */
  async loadAll(onProgress) {
    let done = 0;
    await Promise.all(FILES.map(async (name) => {
      store.set(name, await fetchJson(`data/${name}.json`));
      onProgress?.(++done, FILES.length);
    }));
    log.info('config loaded', FILES.join(', '));
  },

  /** Load only some files (used early for the loading screen). */
  async loadSome(names) {
    await Promise.all(names.map(async (name) => {
      if (!store.has(name)) store.set(name, await fetchJson(`data/${name}.json`));
    }));
  },

  /**
   * Roadmap 3: lay one city's own data files over the shared ones (data/cities/README.md).
   * Call after loadAll(). For every name in the city's `files` list, data/cities/<id>/<name>.json
   * replaces data/<name>.json. A missing city file is logged and the shared file is kept.
   * @returns {string[]} names of the files that were replaced
   */
  async applyCity(cityId) {
    const city = (store.get('cities')?.cities || []).find((c) => c.id === cityId);
    const replaced = [];
    await Promise.all((city?.files || []).map(async (name) => {
      try {
        store.set(name, await fetchJson(`data/cities/${cityId}/${name}.json`));
        replaced.push(name);
      } catch (err) {
        log.warn(`city ${cityId}: ${name}.json not loaded, using the shared file`, err.message);
      }
    }));
    // Roadmap 3 C5: `patches` = files the city only CHANGES. data/cities/<id>/<name>.json is
    // merged into the shared file (mergePatch: objects merge key by key, lists and plain
    // values replace, null removes a key), so the city keeps every shared number it does
    // not mention. Patched names are returned too (callers treat them as the city's own).
    await Promise.all((city?.patches || []).map(async (name) => {
      try {
        const patch = await fetchJson(`data/cities/${cityId}/${name}.json`);
        store.set(name, mergePatch(store.has(name) ? store.get(name) : {}, patch));
        replaced.push(name);
      } catch (err) {
        log.warn(`city ${cityId}: patch ${name}.json not loaded, using the shared file`, err.message);
      }
    }));
    this.cityId = cityId;
    log.info(`city ${cityId}: ${replaced.length ? 'own ' + replaced.join(', ') : 'shared data files'}`);
    return replaced;
  },

  /** Id of the city whose data is loaded (set by applyCity). */
  cityId: null,

  /** Get a loaded data file by name (without .json). */
  get(name) {
    if (!store.has(name)) throw new Error(`config "${name}" is not loaded`);
    return store.get(name);
  },

  has: (name) => store.has(name),
};
