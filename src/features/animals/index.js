// Feature: animals (Roadmap 2 S5; 2026-12-04 the owner's 19 real animal models). Dogs, raccoons
// and roosters on the sidewalks; cows, horses and ponies in Old Dhaka's lanes and the fields with
// pigs and elephants; lions, giraffes and ostriches in the golden desert; tigers and penguins on
// the coconut coast; pigeons, sparrows, tits and parrots on wires and rooftops; seagulls on the
// lakes; whales in the Bay. They live around Shoumik like the pedestrians: appear out of view,
// disappear far away. Nothing walks until assets/animals/animals.glb has loaded.
//   - rig.js     the real models: one InstancedMesh per kind, legs / head / wings / tail moved
//                in the vertex shader (the scans have no skeleton)
//   - models.js + render.js  the old code-built bodies: only a fallback if animals.glb fails
//                (each kind's `fallback` in data/animals.json)
//   - spots.js   where each kind may be (sidewalk, lane, field, wire, roof, water, sea)
//   - brain.js   wander / lie down / graze / swim / perch, flee, fly away
//   - combat.js  (owner request 2026-12-04) they can be shot, stabbed, blown up and run over:
//                they bleed, die, fall on their side in a blood pool (game.targets, kind 'animal')
// Gunshots, explosions and `danger:raised` scare them (birds fly off); a car driving at them
// makes them jump away (Shoumik's own car at speed kills them). Numbers and counts per quality:
// data/animals.json.
//
// Listens: weapon:fired, police:fired, explosion, danger:raised, vehicle:crashed, player:attack.
// Debug / tests: BC.animals.report(), .nearest(kinds), .testSpots()

import { Rng } from '../../core/rng.js';
import { debugLine } from '../../core/debug.js';
import { KIND } from '../../world/layout.js';
import { SidewalkNav } from '../pedestrians/navigation.js';
import { MODELS } from './models.js';
import { AnimalRenderer } from './render.js';
import { RigRenderer } from './rig.js';
import * as THREE from 'three';
import { log } from '../../core/debug.js';
import { AnimalSpots } from './spots.js';
import { AnimalBrain } from './brain.js';
import { hexToLinear } from '../../world/geoBuilder.js';
import { AnimalCombat } from './combat.js';
import { acquireCombatFx } from '../../entities/effects/combatFx.js';

let game = null;
let cfg = null;
let rng = null;
let spots = null;
let brain = null;
let combat = null;  // ./combat.js: hurting, bleeding, dying
let renderer = null;
let animals = [];
let offs = [];
let warm = true;
let carTimer = 0;
let last = null;
const models = {};

function quota() {
  return cfg.quality[game.qualityName] || cfg.quality.medium;
}

function count(kind) {
  let n = 0;
  for (const a of animals) if (a.kind === kind) n++;
  return n;
}

/** Try to add one animal of a kind that is below its number. */
function populate() {
  const q = quota();
  const S = cfg.spawn;
  if (animals.length >= q.total) return;
  const p = game.player.position;
  const cam = game.camera.position;
  const fwd = game.cameraRig.forward();
  const kinds = Object.keys(cfg.kinds).filter((k) => models[k] && (q[k] || 0) > count(k));
  if (!kinds.length) return;
  for (let t = warm ? S.warmTries : S.tries; t > 0; t--) {
    const name = rng.pick(kinds);
    const k = cfg.kinds[name];
    const ang = rng.range(0, Math.PI * 2);
    const maxD = k.where === 'sea' ? S.seaDistance : S.maxDistance;
    const d = rng.range(warm ? 6 : S.minDistance, maxD);
    const s = spots.find(name, k, p.x + Math.sin(ang) * d, p.z + Math.cos(ang) * d, rng);
    if (!s) continue;
    const dist = Math.hypot(s.x - p.x, s.z - p.z);
    if (dist > maxD || dist < (warm ? 4 : S.minDistance)) continue;
    if (!warm && dist < S.minDistanceInView) {
      const cx = s.x - cam.x, cz = s.z - cam.z;
      if ((cx * fwd.x + cz * fwd.z) / (Math.hypot(cx, cz) || 1) > 0.25) continue;
    }
    add(name, k, s);
    if (!warm) return;
    if (animals.length >= q.total) return;
  }
}

function add(name, k, s) {
  const c = hexToLinear(rng.pick(k.colours));
  const a = {
    kind: name, k, model: models[name], x: s.x, y: s.y, z: s.z,
    heading: s.heading ?? rng.range(-Math.PI, Math.PI), scale: rng.range(0.9, 1.1), color: c,
    state: 'idle', timer: rng.range(0.5, 3), pose: 'stand', speed: 0, tx: s.x, tz: s.z,
    legPhase: rng.range(0, 6), legAmp: 0, lie: 0, headPitch: 0, headYaw: 0, wings: 0, flap: 0,
    pitch: 0, bob: 0, hop: 0, vy: 0, seed: rng.range(0, 10), look: 0,
    perched: k.where === 'perch', water: s.water || null, visible: true,
  };
  brain.idle(a);
  combat.attach(a);
  animals.push(a);
}

/**
 * The real models (assets/animals/animals.glb, one node per kind, 1 unit tall). If they cannot
 * load, the old code-built bodies stand in (data/animals.json → kinds.<kind>.fallback).
 */
async function loadModels(g, capacity) {
  const assets = g.assets;
  assets.registerDefault('model.animals', () => null);
  let lib = null;
  try { lib = await assets.load('model.animals'); } catch (err) { log.warn('animals: real models missing, code-built fallback', err); }
  if (!cfg || game !== g) return; // the feature was switched off meanwhile
  if (lib) {
    // Bake each kind's node transform (meshopt keeps a scale there) into its geometry.
    lib.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(lib.matrixWorld).invert();
    const meshes = new Map();
    for (const node of lib.children) {
      node.traverse((o) => {
        if (!o.isMesh || meshes.has(node.name)) return;
        const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        meshes.set(node.name, { geometry: geo, material: o.material });
      });
    }
    for (const name of Object.keys(cfg.kinds)) if (meshes.has(name)) models[name] = RigRenderer.describe(cfg.kinds[name]);
    renderer = new RigRenderer(g.scene, capacity, meshes, cfg.kinds);
    log.info(`animals: ${meshes.size} real models ready`);
    return;
  }
  const modelOf = (name) => cfg.kinds[name]?.fallback;
  for (const name of Object.keys(cfg.kinds)) if (MODELS[modelOf(name)]) models[name] = MODELS[modelOf(name)]();
  renderer = new AnimalRenderer(g.scene, capacity, modelOf);
}

/** After the quality went down: remove the farthest animal of a kind that has too many. */
function trim() {
  const q = quota();
  const over = Object.keys(cfg.kinds).find((name) => count(name) > (q[name] || 0));
  if (!over && animals.length <= q.total) return;
  const p = game.player.position;
  let far = -1, fd = -1;
  animals.forEach((a, i) => {
    if (over && a.kind !== over) return;
    const d = Math.hypot(a.x - p.x, a.z - p.z);
    if (d > fd) { fd = d; far = i; }
  });
  if (far >= 0) removeAt(far);
}

/** Take animal i out of the world (and out of game.targets). */
function removeAt(i) {
  combat.detach(animals[i]);
  animals.splice(i, 1);
}

/** Everything within `radius` of (x, z) runs or flies off. */
function scareAt(x, z, radius) {
  for (const a of animals) {
    if (a.state !== 'dead' && Math.hypot(a.x - x, a.z - z) < radius) brain.scare(a, x, z, true);
  }
}

/** Moving vehicles near animals: jump away; driving straight through one = a hop, then run. */
function checkCars() {
  const fleet = game.fleet;
  if (!fleet) return;
  const B = cfg.behaviour;
  for (const v of fleet.vehicles) {
    const sp = Math.abs(v.speed || 0);
    if (sp < B.carSpeed) continue;
    for (const a of animals) {
      if (a.state === 'dead' || a.state === 'fly' || a.perched || a.water) continue;
      const d = Math.hypot(a.x - v.x, a.z - v.z);
      if (d > B.carRadius) continue;
      if (d < 1.4 + (a.target?.r || 0) && combat.runOver(a, v)) continue;
      if (a.state === 'flee') continue;
      if (d < 1.4) brain.bump(a, v.vx || 0, v.vz || 0);
      else brain.scare(a, v.x, v.z, true);
    }
  }
}

export default {
  id: 'animals',

  init(g) {
    game = g;
    cfg = g.config.get('animals');
    rng = new Rng(g.config.get('world').seed ^ 0xa11a);
    const capacity = {};
    for (const name of Object.keys(cfg.kinds)) {
      capacity[name] = Math.max(...Object.values(cfg.quality).map((q) => q[name] || 0));
    }
    renderer = null;
    for (const name of Object.keys(models)) delete models[name];
    loadModels(g, capacity);
    spots = new AnimalSpots(g, cfg, new SidewalkNav(g.world.layout));
    brain = new AnimalBrain({ game: g, cfg, spots, rng });
    combat = new AnimalCombat({ game: g, cfg, fx: null, brain, spots, scareAt });
    acquireCombatFx(g).then((fx) => { if (combat) combat.fx = fx; }); // blood (Settings → Blood On/Off)
    animals = [];
    warm = true;
    const near = (radius) => ({ x, z }) => scareAt(x, z, radius);
    offs = [
      g.events.on('weapon:fired', near(cfg.behaviour.scareRadius)),
      g.events.on('police:fired', near(cfg.behaviour.scareRadius)),
      g.events.on('explosion', (e) => {
        combat.explosion(e, animals);
        scareAt(e.x, e.z, Math.max(cfg.behaviour.scareRadius, (e.radius || 6) * 3));
      }),
      g.events.on('player:attack', (e) => combat.melee(e, animals)),
      g.events.on('danger:raised', ({ x, z, radius = 12 }) => scareAt(x, z, radius)),
      g.events.on('vehicle:crashed', near(cfg.behaviour.scareRadius * 0.5)),
    ];
    g.animals = {
      list: animals,
      report: () => {
        const byKind = {};
        for (const a of animals) byKind[a.kind] = (byKind[a.kind] || 0) + 1;
        return { total: animals.length, byKind, fleeing: animals.filter((a) => a.state === 'flee' || a.state === 'fly').length, dead: animals.filter((a) => a.state === 'dead').length };
      },
      nearest: (kinds) => {
        const p = game.player.position;
        let best = null, bd = Infinity;
        for (const a of animals) {
          if (kinds && !kinds.includes(a.kind)) continue;
          const d = Math.hypot(a.x - p.x, a.z - p.z);
          if (d < bd) { bd = d; best = a; }
        }
        return best && { kind: best.kind, x: best.x, y: best.y, z: best.z, state: best.state, life: best.life };
      },
      testSpots,
    };
  },

  update(dt) {
    if (!game.player || !renderer) return; // models still loading
    const p = game.player.position;
    // A teleport (jail, tests, the map) starts a fresh fill around the new place.
    if (last && Math.hypot(p.x - last.x, p.z - last.z) > 60) warm = true;
    last = { x: p.x, z: p.z };
    populate();
    trim();
    warm = false;
    carTimer -= dt;
    if (carTimer <= 0) { carTimer = 0.15; checkCars(); }
    const B = cfg.behaviour;
    const S = cfg.spawn;
    for (let i = animals.length - 1; i >= 0; i--) {
      const a = animals[i];
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      const gone = a.state === 'fly' && (d > a.k.fly.gone || a.timer <= 0);
      if (d > S.despawnDistance || gone) { removeAt(i); continue; }
      if (a.state === 'dead') {
        if (combat.updateDead(a, dt)) removeAt(i);
        continue;
      }
      if (d < B.playerRadius && a.state === 'idle') brain.scare(a, p.x, p.z, false);
      brain.update(a, dt);
      combat.update(a, dt);
    }
    renderer.draw(animals);
    debugLine('animals', `animals ${animals.length}`);
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    renderer?.dispose();
    renderer = null;
    for (const a of animals) combat?.detach(a);
    combat = null;
    animals = [];
    if (game) game.animals = null;
  },
};

/** For tools/people-check.js: places to photograph each kind (street, Old Dhaka, a lake, fields). */
function testSpots() {
  const L = game.world.layout;
  const p = game.player.position;
  const out = [{ label: 'street', kinds: ['dog', 'raccoon', 'rooster'], x: p.x, z: p.z }, { label: 'birds', kinds: ['pigeon', 'sparrow', 'tit', 'parrot'], x: p.x, z: p.z }];
  // The Old Dhaka block nearest the middle of Old Dhaka (not one at the edge of the city).
  const olds = L.pieces.filter((q) => q.kind === KIND.BLOCK && L.districts[q.district]?.id === 'old-dhaka' && !q.area);
  if (olds.length) {
    const mx = olds.reduce((s, q) => s + q.x, 0) / olds.length, mz = olds.reduce((s, q) => s + q.z, 0) / olds.length;
    const old = olds.reduce((b, q) => (Math.hypot(q.x - mx, q.z - mz) < Math.hypot(b.x - mx, b.z - mz) ? q : b));
    out.push({ label: 'old-dhaka', kinds: ['cow', 'horse', 'pony'], x: old.x - 3, z: old.z + old.d / 2 });
  }
  const lake = L.pieces.find((q) => q.kind === KIND.WATER && q.w > 40);
  if (lake) out.push({ label: 'lake', kinds: ['seagull'], x: lake.x - 4, z: lake.z + lake.d / 2 });
  const T = game.world.terrain;
  if (T) {
    // One dry, open spot per countryside zone with its animals.
    const zoneKinds = [
      ['northern-fields', ['cow', 'pig', 'elephant', 'horse', 'pony']],
      ['golden-desert', ['lion', 'giraffe', 'ostrich']],
      ['coconut-coast', ['tiger', 'penguin']],
    ];
    const cx = (L.minX + L.maxX) / 2, cz = (L.minZ + L.maxZ) / 2;
    for (const [zoneId, kinds] of zoneKinds) {
      search: for (let r = 400; r < 3200; r += 120) {
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
          const zone = T.zoneAt(x, z);
          if (zone?.id === zoneId && game.world.heightAt(x, z) > game.config.get('world').water.level + 0.5 && !game.world.collision.isBlocked(x, z, 2)) {
            out.push({ label: zoneId, kinds, x, z });
            break search;
          }
        }
      }
    }
    // The beach, for whales out in the Bay.
    const f = T.field;
    if (f?.sea) {
      const z = cz, x = f.shoreX(z) - 10;
      out.push({ label: 'sea', kinds: ['whale'], x, z });
    }
  }
  return out;
}
