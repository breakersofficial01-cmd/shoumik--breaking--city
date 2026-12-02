// Roadmap 3 C2: a trip between two cities.
//
// Leaving (src/features/travel/): startTrip() writes save.data.travel, parks this city's state
// (src/core/city.js) and reloads the page — a fresh page loads only the new city, so nothing of
// the old city stays in a phone's memory.
// Arriving (src/main.js): the travel scene (src/ui/travelScene/) plays while the new city loads;
// waitForCity() tells when "fully loaded" is reached; the travel feature puts Shoumik at the
// arrival counter; endTrip() clears save.data.travel after the player tapped "continue".
//
//   save.data.travel = { from, to, mode, counter, vehicle: { type, color } | null, startedAt }

import { switchCityState } from './city.js';
import { log } from './debug.js';

/** Save, switch the city state, fade to black and reload into the next city. */
export function startTrip(save, { from, to, mode, counter = null, vehicle = null }, fadeSeconds = 0.6) {
  save.data.travel = { from, to, mode, counter, vehicle, startedAt: Date.now() };
  switchCityState(save.data, from, to);
  save.flush();
  save.stopAutosave();           // no later write may undo the switch before the reload
  save.memoryOnly = true;
  log.info(`trip: ${from} → ${to} by ${mode}`);
  const fade = document.createElement('div');
  fade.className = 'travel-fade';
  document.body.appendChild(fade);
  requestAnimationFrame(() => fade.classList.add('on'));
  // ?city= would switch the city again on the reload: drop it.
  const url = new URL(location.href);
  url.searchParams.delete('city');
  setTimeout(() => location.replace(url.toString()), fadeSeconds * 1000);
}

/** The trip in the save, if it is for the city being loaded (else it is dropped). */
export function currentTrip(save, cityId) {
  const tr = save.data.travel;
  if (!tr) return null;
  if (tr.to !== cityId) { save.data.travel = null; return null; }
  return tr;
}

export function endTrip(save) {
  save.data.travel = null;
  save.flush();
}

/**
 * Resolve when the city is fully loaded: the boot downloads and (loadAll) the after-start files,
 * or after maxSeconds whatever is still missing (it keeps loading while playing).
 * The streamer normally downloads after-start files only while playing; during a trip nothing
 * else needs the network, so they are started here as fast as the streamer allows.
 * @param {import('./streamer.js').Streamer|null} streamer
 */
export function waitForCity(streamer, { loadAll = true, maxSeconds = 75, onProgress = null } = {}) {
  const t0 = performance.now();
  return new Promise((resolve) => {
    const tick = () => {
      let frac = 1;
      let busy = false;
      if (streamer) {
        if (loadAll) streamer.drain(4);
        const r = streamer.report();
        const total = r.done + r.failed + r.loading + (loadAll ? r.waiting : 0);
        frac = total ? (r.done + r.failed) / total : 1;
        busy = r.loading > 0 || (loadAll && r.waiting > 0);
      }
      onProgress?.(frac);
      const late = (performance.now() - t0) / 1000 > maxSeconds;
      if (!busy || late) {
        if (late && busy) log.warn('trip: the city is still loading after maxWaitSeconds; the rest loads while playing');
        resolve();
        return;
      }
      setTimeout(tick, 250);
    };
    tick();
  });
}
