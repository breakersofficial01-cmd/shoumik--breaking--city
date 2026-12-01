// Feature: physicsFx — Jolt Physics extras (owner-approved 2026-12-01). Numbers: data/physics.json.
//
// Only on the qualities in data/physics.json → qualities (Medium / High), and only a few seconds
// AFTER the game has started, Jolt (WebAssembly, ~0.9 MB compressed, from the pinned CDN in
// index.html's import map) is downloaded. Then every explosion also:
//   - throws debris chunks that bounce off the ground and the walls   (./debris.js)
//   - sends an exploding vehicle flying, tumbling, landing on its roof / side   (./flights.js)
//   - knocked-down 3D people near the camera become real ragdolls (./ragdoll.js, ./flights.js)
// and every person hit by a vehicle near the camera becomes a ragdoll thrown by the car (2026-12-01).
// Nothing else changes: driving, walking, collisions, damage and wanted stars stay on the game's
// own arcade physics. On Low, when Jolt fails to load, or with the feature off, explosions look
// exactly as before. Automated test browsers skip Jolt unless the URL has ?jolt=1.
//
// Jolt only knows what is near a blast: the ground there (a flat slab) and the collision boxes of
// world.collision within statics.radius (walls / buildings as boxes statics.height tall). They are
// removed again when nothing is flying any more, and the step only runs while something moves.
//
// Events  listens explosion { x, z, radius, power }, vehicle:exploded { id }, quality:changed, game:started,
//                 ped:struck { person, x, z, vx, vz, speed, side } (a vehicle hit someone: ragdoll, sets e.handled)
// Debug   BC.physicsFx.report(), BC.physicsFx.blast(x, z)  (?debug=1)

import { debug, debugLine, log } from '../../core/debug.js';
import { Rng } from '../../core/rng.js';
import { COLLIDE } from '../../world/collision.js';
import { JoltWorld } from '../../entities/physics/joltWorld.js';
import { Debris } from './debris.js';
import { Flights } from './flights.js';

let game = null;
let cfg = null;
let state = 'off';       // off | waiting | loading | ready | failed
let wait = 0;
let ctx = null;          // { game, cfg, world, rng, fleet }
let debris = null;
let flights = null;
let statics = new Map(); // "x0,z0,x1,z1" → Jolt body id
let acc = 0;
let stepMs = 0;          // average ms per frame spent in Jolt
let blasts = 0;
let offs = [];

const wanted = () => cfg.qualities.includes(game.qualityName) && !(navigator.webdriver && debug.flag('jolt') !== '1');

async function load() {
  state = 'loading';
  try {
    const world = await JoltWorld.create({ gravity: cfg.gravity, maxBodies: cfg.maxBodies });
    ctx = { game, cfg, world, rng: new Rng(game.config.get('world').seed ^ 0x1017), fleet: game.fleet };
    const q = game.qualityName;
    debris = new Debris(ctx, cfg.debris.max[q] ?? cfg.debris.max.medium);
    flights = new Flights(ctx);
    state = 'ready';
    log.info('physicsFx: Jolt ready');
  } catch (err) {
    state = 'failed';
    log.warn('physicsFx: Jolt did not load — explosions stay as before', err?.message || err);
  }
}

function unload() {
  flights?.clear();
  debris?.dispose();
  clearStatics();
  ctx?.world.dispose();
  ctx = debris = flights = null;
  state = 'off';
}

/** Ground slab + nearby walls around a blast (once per area). */
function addStatics(x, z) {
  const S = cfg.statics, w = ctx.world, W = game.world;
  const gy = W.heightAt(x, z);
  const half = S.slab / 2;
  const slabKey = `g${Math.round(x / 20)},${Math.round(z / 20)}`;
  if (!statics.has(slabKey)) statics.set(slabKey, w.addStatic(x - half, gy - 1, z - half, x + half, gy, z + half));
  const col = W.collision;
  const r = S.radius;
  const ids = [...col.query(x - r, z - r, x + r, z + r)];
  for (const id of ids) {
    const b = col.boxes;
    const flags = b[id * 5 + 4];
    if (!(flags & COLLIDE.SOLID)) continue;
    // Clip huge boxes (river, edge of the map) to the area round the blast.
    const x0 = Math.max(b[id * 5], x - r), z0 = Math.max(b[id * 5 + 1], z - r);
    const x1 = Math.min(b[id * 5 + 2], x + r), z1 = Math.min(b[id * 5 + 3], z + r);
    if (x1 <= x0 || z1 <= z0) continue;
    const key = `${x0.toFixed(1)},${z0.toFixed(1)},${x1.toFixed(1)},${z1.toFixed(1)}`;
    if (statics.has(key)) continue;
    const by = W.heightAt((x0 + x1) / 2, (z0 + z1) / 2);
    statics.set(key, w.addStatic(x0, by - 0.5, z0, x1, by + S.height, z1));
  }
}

function clearStatics() {
  if (ctx) for (const id of statics.values()) ctx.world.remove(id);
  statics.clear();
}

function onExplosion({ x, z, radius = 6 }) {
  if (state !== 'ready' || !Number.isFinite(x)) return;
  blasts++;
  addStatics(x, z);
  const q = game.qualityName;
  debris.spawn(x, game.world.heightAt(x, z), z, cfg.debris.count[q] ?? cfg.debris.count.medium);
  flights.throwPeople(x, z, radius, cfg.ragdoll.max[q] ?? cfg.ragdoll.max.medium);
}

/** A vehicle hit a person (pedestrians feature, 2026-12-01). Sets `handled` when a ragdoll took over. */
function onStruck(e) {
  if (state !== 'ready' || !e.person) return;
  const q = game.qualityName;
  addStatics(e.x, e.z);
  if (flights.hitPerson(e.person, { vx: e.vx, vz: e.vz, speed: e.speed, side: e.side }, cfg.ragdoll.max[q] ?? cfg.ragdoll.max.medium)) e.handled = true;
}

function onVehicleExploded({ id }) {
  if (state !== 'ready') return;
  const v = game.fleet?.vehicles.find((x) => x.id === id);
  if (!v) return;
  addStatics(v.x, v.z);
  flights.launch(v);
}

export default {
  id: 'physicsFx',

  init(g) {
    game = g;
    cfg = g.config.get('physics');
    state = wanted() ? 'waiting' : 'off';
    wait = cfg.loadDelaySeconds;
    offs = [
      g.events.on('vehicle:exploded', onVehicleExploded), // before 'explosion' (same blast)
      g.events.on('explosion', onExplosion),
      g.events.on('ped:struck', onStruck),         // run over: a real ragdoll (2026-12-01)
      g.events.on('quality:changed', () => {
        if (!wanted()) { if (state === 'ready') unload(); state = 'off'; }
        else if (state === 'off') { state = 'waiting'; wait = 0; }
      }),
    ];
    g.physicsFx = {
      get state() { return state; },
      get world() { return ctx?.world || null; },
      get debris() { return debris; },
      get flights() { return flights; },
      // Debug / tools: a harmless blast (flames like a grenade, no damage) at (x, z).
      blast: (x, z, radius = 6) => {
        g.fleet?.blast(x, g.world.heightAt(x, z), z, radius, 0, null);
        g.events.emit('explosion', { x, z, radius, power: 1, by: null });
      },
      report: () => ({
        state, blasts, bodies: ctx?.world.count || 0, statics: statics.size, debris: debris?.list.length || 0,
        spawned: debris?.spawned || 0, wrecksFlying: flights?.wrecks.length || 0, wrecksFlown: flights?.flown || 0,
        ragdolls: flights?.thrown || 0, carHits: flights?.hits || 0, ragdollsMoving: flights?.ragdolls.filter((r) => r.moving).length || 0, ragdollsLying: flights?.ragdolls.filter((r) => !r.moving).length || 0, stepMs: +stepMs.toFixed(3),
        lastLanding: flights?.lastLanding || null,
      }),
    };
  },

  update(dt) {
    if (state === 'waiting') {
      wait -= dt;
      if (wait <= 0) load();
      return;
    }
    if (state !== 'ready') return;
    const busy = debris.active || flights.active;
    if (busy) {
      const S = cfg.step;
      const t0 = performance.now();
      acc = Math.min(acc + dt, S.seconds * S.maxPerFrame);
      let n = 0;
      while (acc >= S.seconds && n < S.maxPerFrame) { ctx.world.step(S.seconds, 1); acc -= S.seconds; n++; }
      stepMs += (performance.now() - t0 - stepMs) * 0.1;
    } else if (statics.size) {
      clearStatics();
    }
    debris.update(dt);
    flights.update(dt);
    debugLine('physicsFx', `jolt ${ctx.world.count} bodies · ${debris.list.length} debris · ${flights.wrecks.length} wrecks · ${flights.ragdolls.length} ragdolls · ${stepMs.toFixed(2)} ms`);
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    if (state === 'ready') unload();
  },
};
