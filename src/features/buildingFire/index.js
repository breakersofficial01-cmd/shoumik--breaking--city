// Feature: buildingFire (owner request 2026-12-04) — city buildings catch fire.
//
// What sets an ordinary building alight (numbers: data/fire.json):
//   - an explosion next to its wall: grenade, launcher shell, tank shell, Apache rocket, a car
//     blowing up (event `explosion`)
//   - a molotov breaking next to it (event `molotov:burst`, from the weapons feature)
//   - shooting its walls again and again: bulletsToIgnite hits (event `bullet:wall`); it starts to
//     smoke halfway
// A fire grows, burns (flames out of the walls and the roof, a tall smoke column), can jump to a
// building next door, then smoulders and goes out. The building is left blackened (a dark soot
// shell over it) until Shoumik has gone far away. Standing next to a burning wall hurts. Setting a
// building alight is the crime 'arson'. Landmarks never burn (./finder.js).
//
// Events  listens explosion, molotov:burst, bullet:wall
//         sends   building:fire { x, z, by }, crime:committed { type: 'arson' }, danger:raised,
//                 player:damage { by: 'fire' }, toast:show (fire.started)
// Debug: BC.fires (list, ignite(x, z), report()).

import * as THREE from 'three';
import { log, debugLine } from '../../core/debug.js';
import { Particles } from '../../entities/effects/particles.js';
import { buildingsNear, rectDistance } from './finder.js';

let game = null;
let cfg = null;
let fx = null;          // own particle system (2 draw calls)
let root = null;
let sootGeo = null;
const fires = new Map(); // building → fire record
const hits = new Map();  // building → { n, t } bullet hits
let heatTick = 0;
let offs = [];

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Set building `b` (standing on piece `p`) alight. by = 'player' | 'army' | null. */
function ignite(b, p, by = null) {
  if (fires.has(b)) {
    const f = fires.get(b);
    if (f.stage !== 'burn') { f.stage = 'burn'; f.t = Math.min(f.t, cfg.burnSeconds * 0.5); }
    return f;
  }
  const burning = [...fires.values()].filter((f) => f.stage === 'burn').length;
  if (burning >= cfg.maxBurning) return null;
  const f = {
    b, y0: p.y || 0, t: 0, stage: 'burn', glow: 0, spreadIn: cfg.spread.every, dangerIn: 0,
    cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, soot: makeSoot(b, p.y || 0), spots: [],
  };
  // Hot spots: windows (and the roof) the flames come out of; more of them burn as it grows.
  const n = Math.round(cfg.flames.spots[0] + Math.random() * (cfg.flames.spots[1] - cfg.flames.spots[0]));
  for (let i = 0; i < n; i++) f.spots.push(flamePoint(f, {}));
  f.spots.sort((a, c) => a.y - c.y);   // the fire climbs from the lower floors
  fires.set(b, f);
  hits.delete(b);
  game.events.emit('building:fire', { x: f.cx, z: f.cz, by });
  game.events.emit('danger:raised', { x: f.cx, z: f.cz, radius: cfg.dangerRadius, source: 'fire' });
  if (by === 'player') {
    game.events.emit('crime:committed', { type: 'arson', x: f.cx, z: f.cz });
    game.events.emit('toast:show', { key: 'fire.started', seconds: 3 });
  }
  tidySoot();
  return f;
}

/** A dark see-through box just outside the walls: the building blackens as it burns. */
function makeSoot(b, y0) {
  const mat = new THREE.MeshBasicMaterial({ color: cfg.soot.color, transparent: true, opacity: 0, depthWrite: false });
  const m = new THREE.Mesh(sootGeo, mat);
  m.position.set((b.x0 + b.x1) / 2, y0 + b.h / 2, (b.z0 + b.z1) / 2);
  m.scale.set(b.x1 - b.x0 + 0.25, b.h + 0.2, b.z1 - b.z0 + 0.25);
  m.userData.noCastShadow = true;
  m.renderOrder = 1;
  root.add(m);
  return m;
}

/** Only the newest maxCharred burnt shells are kept. */
function tidySoot() {
  const list = [...fires.values()];
  if (list.length <= cfg.soot.maxCharred) return;
  const out = list.filter((f) => f.stage === 'out').slice(0, list.length - cfg.soot.maxCharred);
  for (const f of out) forget(f);
}

function forget(f) {
  f.soot.removeFromParent();
  f.soot.material.dispose();
  fires.delete(f.b);
}

// ------------------------------------------------------------------ what sets buildings alight
function onExplosion({ x, z, radius = 6, by = null }) {
  const reach = radius * 0.6 + cfg.explosionReach;
  for (const { b, piece } of buildingsNear(game.world, x, z, reach).slice(0, 2)) ignite(b, piece, by);
}

function onMolotov({ x, z, radius = 3 }) {
  const near = buildingsNear(game.world, x, z, radius * 0.5 + cfg.molotovReach)[0];
  if (near) ignite(near.b, near.piece, 'player');
}

function onBullet({ x, y, z }) {
  const near = buildingsNear(game.world, x, z, 0.8)[0];
  if (!near || fires.get(near.b)?.stage === 'burn') return;
  const now = performance.now() / 1000;
  let h = hits.get(near.b);
  if (!h || now - h.t > cfg.hitMemorySeconds) h = { n: 0, t: now };
  h.n++; h.t = now;
  hits.set(near.b, h);
  if (h.n >= cfg.smokeAfterBullets) {
    // Smoke coming out of the bullet holes: it is about to go up.
    fx.emit('smoke', { x, y, z, vy: rand(0.6, 1.4), life: 2.5, size: [0.6, 2.2], color: cfg.smoke.color });
  }
  if (h.n >= cfg.bulletsToIgnite) ignite(near.b, near.piece, 'player');
}

// ------------------------------------------------------------------ each frame
/** A random point on the building's walls (a little outside) or roof. */
function flamePoint(f, out) {
  const b = f.b;
  const w = b.x1 - b.x0, d = b.z1 - b.z0;
  out.roof = Math.random() < 0.25;
  if (out.roof) {
    out.x = rand(b.x0 + 1, b.x1 - 1); out.z = rand(b.z0 + 1, b.z1 - 1); out.y = f.y0 + b.h + 0.3;
    return out;
  }
  const u = Math.random() * 2 * (w + d);
  if (u < w) { out.x = b.x0 + u; out.z = b.z0 - 0.3; }
  else if (u < 2 * w) { out.x = b.x0 + u - w; out.z = b.z1 + 0.3; }
  else if (u < 2 * w + d) { out.x = b.x0 - 0.3; out.z = b.z0 + u - 2 * w; }
  else { out.x = b.x1 + 0.3; out.z = b.z0 + u - 2 * w - d; }
  // Floors burn from where it started upwards: more flames high up (windows), some at the bottom.
  out.y = f.y0 + 1 + (b.h - 1) * Math.pow(Math.random(), 0.6);
  return out;
}

const _pt = {};
function burnEffects(f, dt, strength, camDist) {
  if (camDist > cfg.drawDistance) return;
  const F = cfg.flames, S = cfg.smoke, q = cfg.quality[game.qualityName] ?? 1;
  // Bigger buildings get more flames (but not without limit).
  const size = Math.min(2, Math.sqrt((f.b.x1 - f.b.x0) * (f.b.z1 - f.b.z0)) / 12);
  if (f.stage === 'burn') {
    const live = Math.max(1, Math.ceil(f.spots.length * strength));
    let n = F.perSecond * strength * q * size * dt;
    while (n > 0) {
      if (n < 1 && Math.random() > n) break;
      n--;
      const sp = f.spots[Math.floor(Math.random() * live)];
      const roof = sp.roof ? 1.5 : 1;
      const s = rand(F.size[0], F.size[1]) * (0.6 + strength * 0.6) * roof;
      fx.emit('fire', { x: sp.x + rand(-0.8, 0.8), y: sp.y + rand(-0.4, 0.6), z: sp.z + rand(-0.8, 0.8), vx: rand(-0.4, 0.4), vy: rand(F.rise[0], F.rise[1]), vz: rand(-0.4, 0.4), life: rand(F.life[0], F.life[1]), size: [s, s * 0.35], color: pick(F.colors) });
    }
  }
  let m = S.perSecond * Math.max(0.25, strength) * q * size * dt;
  while (m > 0) {
    if (m < 1 && Math.random() > m) break;
    m--;
    const b = f.b;
    fx.emit('smoke', { x: rand(b.x0, b.x1), y: f.y0 + b.h + 1.5, z: rand(b.z0, b.z1), vx: rand(-0.6, 0.6) + 0.8, vy: rand(S.rise[0], S.rise[1]), vz: rand(-0.6, 0.6), life: rand(S.life[0], S.life[1]), size: S.size, color: f.stage === 'burn' ? S.color : S.smoulderColor });
  }
}

/** Fire at full strength may jump to the building next door. */
function spread(f, dt) {
  f.spreadIn -= dt;
  if (f.spreadIn > 0) return;
  f.spreadIn = cfg.spread.every;
  if (Math.random() > cfg.spread.chance) return;
  const b = f.b;
  const next = buildingsNear(game.world, f.cx, f.cz, Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2 + cfg.spread.gap)
    .find((n) => n.b !== b && !fires.has(n.b));
  if (next) ignite(next.b, next.piece, null);
}

/** Standing next to a burning wall hurts (a few times a second). */
function heat(dt) {
  heatTick -= dt;
  if (heatTick > 0) return;
  heatTick = 0.25;
  const p = game.player;
  if (!p || p.dead || p.mode !== 'onFoot' || p.deck) return;
  for (const f of fires.values()) {
    if (f.stage !== 'burn' || f.t < cfg.growSeconds * 0.3) continue;
    if (rectDistance(f.b, p.position.x, p.position.z) < cfg.heat.radius && p.position.y < f.y0 + f.b.h) {
      game.events.emit('player:damage', { amount: cfg.heat.damagePerSecond * 0.25, by: 'fire', x: f.cx, z: f.cz });
      return;
    }
  }
}

export default {
  id: 'buildingFire',

  async init(g) {
    game = g;
    cfg = g.config.get('fire');
    const glow = await g.assets.load('texture.glow');
    fx = new Particles(g.scene, glow, cfg.particles);
    root = new THREE.Group();
    root.name = 'building-fires';
    g.scene.add(root);
    sootGeo = new THREE.BoxGeometry(1, 1, 1);
    offs = [
      g.events.on('explosion', onExplosion),
      g.events.on('molotov:burst', onMolotov),
      g.events.on('bullet:wall', onBullet),
    ];
    g.fires = {
      get list() { return [...fires.values()]; },
      /** Debug / tools: set the nearest building to (x, z) alight. */
      ignite: (x, z, by = 'player') => { const n = buildingsNear(g.world, x, z, 30)[0]; return n ? !!ignite(n.b, n.piece, by) : false; },
      hitsOn: (x, z) => { const n = buildingsNear(g.world, x, z, 1)[0]; return n ? hits.get(n.b)?.n || 0 : 0; },
      report: () => ({ fires: fires.size, burning: [...fires.values()].filter((f) => f.stage === 'burn').length, particles: fx.fire.items.length + fx.smoke.items.length }),
    };
    log.info('buildingFire ready');
  },

  update(dt) {
    if (!game.player || !fires.size) { if (fx) fx.update(dt, game.camera); return; }
    const cam = game.camera.position;
    const p = game.player.position;
    for (const f of [...fires.values()]) {
      f.t += dt;
      if (f.stage === 'burn' && f.t > cfg.growSeconds + cfg.burnSeconds) { f.stage = 'smoulder'; f.t = 0; }
      else if (f.stage === 'smoulder' && f.t > cfg.smoulderSeconds) { f.stage = 'out'; f.t = 0; }
      const strength = f.stage === 'burn' ? Math.min(1, 0.15 + f.t / cfg.growSeconds) : f.stage === 'smoulder' ? Math.max(0, 1 - f.t / cfg.smoulderSeconds) * 0.5 : 0;
      // The soot darkens while it burns and stays.
      const soot = f.stage === 'burn' ? Math.min(1, f.t / (cfg.growSeconds + cfg.burnSeconds * 0.5)) : 1;
      f.soot.material.opacity = cfg.soot.maxOpacity * soot;
      if (f.stage !== 'out') burnEffects(f, dt, strength, Math.hypot(f.cx - cam.x, f.cz - cam.z));
      if (f.stage === 'burn' && strength >= 1) spread(f, dt);
      if (f.stage === 'burn') {
        f.dangerIn -= dt;
        if (f.dangerIn <= 0) { f.dangerIn = 5; game.events.emit('danger:raised', { x: f.cx, z: f.cz, radius: cfg.dangerRadius * 0.6, source: 'fire' }); }
      }
      if (f.stage === 'out' && Math.hypot(f.cx - p.x, f.cz - p.z) > cfg.forgetDistance) forget(f);
    }
    heat(dt);
    fx.update(dt, game.camera);
    debugLine('fire', `fires ${fires.size} (${[...fires.values()].filter((f) => f.stage === 'burn').length} burning)`);
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    for (const f of [...fires.values()]) forget(f);
    hits.clear();
    fx?.dispose();
    sootGeo?.dispose();
    root?.removeFromParent();
    if (game) delete game.fires;
  },
};
