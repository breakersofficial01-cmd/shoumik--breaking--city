// Roadmap 3 (C1): which city is loaded, and the save state that belongs to ONE city.
//
// The game holds one city at a time (data/cities.json). Most of the save travels with Shoumik
// (cash, weapons, outfits, lessons...). A few fields only make sense in the city they were made
// in. Those are the CITY_KEYS below. Features keep reading them at the top level of the save
// (save.data.home, save.data.garage...). When Shoumik leaves a city they are parked in
// save.data.cities[<old id>] and the new city's copy is put back, so no feature has to know
// about cities.
//
//   resolveStartCity(citiesCfg, data, opts)  -> city id to load now (and switches the save to it)
//   switchCityState(data, fromId, toId)      -> park the old city's state, restore the new one
//   cityEntry(citiesCfg, id)                 -> the entry of data/cities.json (or null)
//   isCityUnlocked(data, id, citiesCfg)      -> true when the player may travel there
//   cityUnlockPrice(game, id)                -> Taka to unlock (Products tab → economy.cityUnlock)

import { log } from './debug.js';

/** Save fields that belong to the city they were made in (see the save defaults in save.js). */
export const CITY_KEYS = ['player', 'home', 'garage'];

/** @returns {object|null} the city entry of data/cities.json */
export function cityEntry(citiesCfg, id) {
  return (citiesCfg?.cities || []).find((c) => c.id === id) || null;
}

/** The default city is always open; the others once their unlock price was paid. */
export function isCityUnlocked(data, id, citiesCfg) {
  if (id === citiesCfg?.defaultCity) return true;
  return Array.isArray(data?.unlockedCities) && data.unlockedCities.includes(id);
}

/** Taka to unlock a city: a Products-tab row (kind city) wins over data/economy.json → cityUnlock. */
export function cityUnlockPrice(game, id) {
  const row = (game.content?.get('products') || []).find((p) => p.kind === 'city' && p.id === id);
  if (row && row.active !== false && Number.isFinite(row.price)) return row.price;
  return game.config.get('economy').cityUnlock?.[id] ?? 0;
}

/**
 * Park the state of `fromId` and restore the state of `toId` (empty = a first visit, so the
 * features use their defaults: spawn point, no home, default garage).
 */
export function switchCityState(data, fromId, toId) {
  if (fromId === toId) return;
  data.cities = data.cities || {};
  const parked = {};
  for (const k of CITY_KEYS) parked[k] = data[k] ?? null;
  data.cities[fromId] = parked;
  const back = data.cities[toId] || {};
  for (const k of CITY_KEYS) data[k] = back[k] ?? null;
  delete data.cities[toId];
  data.city = toId;
  log.info(`city: ${fromId} → ${toId}`);
}

/**
 * Decide which city to load at boot.
 *  - normally the city in the save (or data/cities.json → defaultCity);
 *  - `requested` (the ?city= link) switches to another city, but only to an unlocked one,
 *    unless `allowLocked` (test tools with ?autostart=1).
 * An unknown city in the save (e.g. removed from data) falls back to the default city.
 * @returns {string} the city id
 */
export function resolveStartCity(citiesCfg, data, { requested = null, allowLocked = false } = {}) {
  const fallback = citiesCfg?.defaultCity || 'breaking';
  let current = cityEntry(citiesCfg, data.city) ? data.city : null;
  if (!current) {
    if (data.city && data.city !== fallback) switchCityState(data, data.city, fallback);
    current = fallback;
    data.city = fallback;
  }
  if (requested && requested !== current) {
    if (!cityEntry(citiesCfg, requested)) log.warn(`city: "${requested}" is not in data/cities.json`);
    else if (!allowLocked && !isCityUnlocked(data, requested, citiesCfg)) log.warn(`city: "${requested}" is locked`);
    else {
      switchCityState(data, current, requested);
      current = requested;
    }
  }
  return current;
}
