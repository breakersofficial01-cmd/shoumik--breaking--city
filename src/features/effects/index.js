// Feature: effects (Roadmap 2 G4). Extra eye candy on Medium/High; Low has none of it, so Low
// looks and runs as before.
//   clouds       moving clouds over the painted sky, coloured by the time of day and the rain
//   splashes     rain splash rings on the ground around the camera while it rains
//   reflections  neon signs, street lamps and car lights as streaks on wet roads and puddles
//   carLights    headlights, tail lights (brighter when braking), beams on the road; a real spot
//                light on the player's own vehicle on High
//   birds        flocks circling over the city by day
// All made in code (no downloads). Numbers: data/effects.json; how much per quality:
// data/quality.json → skyClouds, rainSplashes, wetReflections, carLights, carSpotLights, birds.
//
// Reads:   game.clock.hour, game.weather { rain, wet }, world.cityShading.windows (0 day .. 1
//          night, set by dayNight), game.fleet.vehicles, world.street.heads, chunk sign spots
// Listens: quality:changed (rebuild), interior:changed (hide all indoors)
// Shares:  game.effects = { report(), parts }  (tools/effects-check.js, ?debug=1 line)

import { debugLine, log } from '../../core/debug.js';
import { Clouds } from './clouds.js';
import { Splashes } from './splashes.js';
import { Reflections } from './reflections.js';
import { CarLights } from './carLights.js';
import { Birds } from './birds.js';

let game = null;
let cfg = null;
let parts = {};
let offs = [];
let indoors = false;
let debugTimer = 0;

/** (Re)make the effects for the current quality level. */
function build() {
  for (const p of Object.values(parts)) p.dispose();
  parts = {};
  const q = game.quality || {};
  try {
    if (cfg.clouds.enabled && q.skyClouds > 0) parts.clouds = new Clouds(game, cfg.clouds, q.skyClouds);
    if (cfg.splashes.enabled && q.rainSplashes > 0) parts.splashes = new Splashes(game, cfg.splashes, q.rainSplashes);
    if (cfg.carLights.enabled && q.carLights > 0) parts.carLights = new CarLights(game, cfg.carLights, q);
    if (cfg.reflections.enabled && q.wetReflections > 0) parts.reflections = new Reflections(game, cfg.reflections, q.wetReflections, parts.carLights);
    if (cfg.birds.enabled && q.birds > 0) parts.birds = new Birds(game, cfg.birds, q.birds);
  } catch (err) {
    // An effect must never stop the game: log it and carry on without the rest.
    log.warn('effects: could not build', err);
  }
  log.info(`effects: ${Object.keys(parts).join(', ') || 'none'} (${game.qualityName})`);
}

/** Update every effect once (the game loop; tools call it through game.effects.step while paused). */
function step(dt) {
  if (!Object.keys(parts).length) return;
  const ctx = {
    hour: game.clock?.hour ?? 17,
    dark: game.world.cityShading?.windows ?? 0,  // 0 day .. 1 night (dayNight sets it)
    rain: game.weather?.rain ?? 0,
    wet: game.weather?.wet ?? 0,
    indoors,
  };
  // carLights before reflections (the reflections use its lit lamps): object key order.
  for (const p of Object.values(parts)) p.update(dt, ctx);
}

export default {
  id: 'effects',

  init(g) {
    game = g;
    cfg = g.config.get('effects');
    build();
    offs = [
      g.events.on('quality:changed', build),
      g.events.on('interior:changed', ({ inside }) => { indoors = !!inside; }),
    ];
    g.effects = {
      get parts() { return parts; },
      step,
      report: () => Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, p.report()])),
    };
  },

  update(dt) {
    step(dt);
    debugTimer -= dt;
    if (debugTimer <= 0 && game.effects) {
      debugTimer = 1;
      const r = game.effects.report();
      debugLine('effects', `fx: clouds ${r.clouds ? 'on' : '-'} · splashes ${r.splashes?.visible ? 'on' : '-'} · wet streaks ${r.reflections?.streaks ?? '-'} · car lights ${r.carLights?.vehicles ?? '-'} · birds ${r.birds?.visible ? r.birds.birds : '-'}`);
    }
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    for (const p of Object.values(parts)) p.dispose();
    parts = {};
    if (game) game.effects = null;
  },
};
