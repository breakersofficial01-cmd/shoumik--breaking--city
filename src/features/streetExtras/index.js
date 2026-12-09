// Feature: streetExtras (Roadmap 3 C5). Street details that only some cities have, all from
// data/streetExtras.json (the shared file lists nothing; a city fills it in its own patch, e.g.
// data/cities/city2/streetExtras.json for Shoumik City):
//   subways  subway entrances on the sidewalk: a stairwell going down behind dark green
//            railings, two glowing globe lamps and an English sign (scenery: you cannot go
//            down; the elevated train is the ride). list = [{ col, row, corner, side, along }]:
//            the junction, the sidewalk corner (NE/NW/SE/SW), which sidewalk (ns | ew) and
//            metres along it from the corner.
//   steam    steam from street vents: a grate (and some striped stacks) in the road near
//            junctions, picked by seed; soft puffs rise from the vents near Shoumik
//            (puffs per vent per quality, only the `active` nearest vents puff).
//   phoneBoxes  (Roadmap 3 C6, White Mountain City) red telephone boxes on the sidewalks,
//            picked by seed (phoneBoxes.js). The subway entrances' text and colours are data
//            too, so City 3 shows "UNDERGROUND" entrances with its own colours.
// All entrances and vents are merged into a few meshes; the puffs are one pool of sprites.
//
// Listens game:ready (map blips).  Sends map:blips { id: 'subways' }.

import * as THREE from 'three';
import { Rng } from '../../core/rng.js';
import { GeoBuilder, hexToLinear, shade } from '../../world/geoBuilder.js';
import { markGlow } from '../../world/graphics/glow.js';
import { cornerPoint } from '../shops/markers.js';
import { isRoad, KIND } from '../../world/layout.js';
import { log } from '../../core/debug.js';
import { placePhoneBoxes, buildPhoneBoxes } from './phoneBoxes.js';

let game = null;
let cfg = null;
let group = null;
let entrances = [];   // { x, z, y, angle }
let vents = [];       // { x, z, y, stack }
let phones = [];      // { x, z, y } (Roadmap 3 C6)
let puffs = [];       // { sprite, vent, age, life, drift }
let offs = [];
let time = 0;
let scanTimer = 0;
let activeVents = [];

/** A canvas sign with the entrance text (English, like the city's other signs). */
function signTexture(C) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = C.signColor; g.fillRect(0, 0, 256, 64);
  g.fillStyle = C.signText; g.font = '700 34px Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(C.text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Where each subway entrance stands: on the sidewalk, `along` metres from the corner. */
function placeSubways(C) {
  const L = game.world.layout;
  for (const e of C.list || []) {
    const p = cornerPoint(game.world, e.col, e.row, e.corner || 'NE', 0.5);
    if (!p) { log.warn(`streetExtras: no sidewalk for the subway entrance at ${e.col},${e.row}`); continue; }
    const centre = L.crossingCentre(e.col, e.row);
    const sx = Math.sign(p.x - centre.x) || 1, sz = Math.sign(p.z - centre.z) || 1;
    const alongZ = e.side !== 'ew';
    const a = e.along ?? C.along;
    const x = alongZ ? p.x : p.x + sx * a;
    const z = alongZ ? p.z + sz * a : p.z;
    if (game.world.collision.isBlocked(x, z, 1)) { log.warn(`streetExtras: subway entrance at ${e.col},${e.row} is blocked`); continue; }
    entrances.push({ x, z, y: game.world.heightAt(x, z), angle: alongZ ? 0 : Math.PI / 2, back: alongZ ? sz : sx });
  }
}

/** One merged mesh for all entrances (railings, steps, lamp posts) + glowing globes + signs. */
function buildSubways(C) {
  const body = new GeoBuilder(), glow = new GeoBuilder();
  const rail = hexToLinear(C.railColor), stair = hexToLinear(C.stairColor), dark = hexToLinear('#101214');
  const globe = hexToLinear(C.globeColor);
  const L = C.length, W = C.width, H = C.railHeight;
  const signs = [];
  for (const e of entrances) {
    // Local frame: x across the stairs, z along them (+z = the closed end, away from the corner).
    const P = (x, z) => (e.angle === 0 ? [e.x + x, e.z + z * e.back] : [e.x + z * e.back, e.z + x]);
    const box = (x0, y0, z0, x1, y1, z1, col) => {
      const [ax, az] = P(x0, z0), [bx, bz] = P(x1, z1);
      body.box(Math.min(ax, bx), e.y + y0, Math.min(az, bz), Math.max(ax, bx), e.y + y1, Math.max(az, bz), shade(col, 0.75), col, 0, 'nsewt');
    };
    // The dark stairwell opening and the steps going down into it.
    box(-W / 2, 0.01, -L / 2, W / 2, 0.04, L / 2, dark);
    for (let i = 0; i < 6; i++) box(-W / 2 + 0.1, 0.04, -L / 2 + i * (L / 7), W / 2 - 0.1, 0.06, -L / 2 + i * (L / 7) + 0.25, stair);
    // Railings on both sides and across the closed end.
    box(-W / 2 - 0.08, 0, -L / 2, -W / 2, H, L / 2, rail);
    box(W / 2, 0, -L / 2, W / 2 + 0.08, H, L / 2, rail);
    box(-W / 2 - 0.08, 0, L / 2, W / 2 + 0.08, H, L / 2 + 0.08, rail);
    // Two lamp posts with glowing globes at the open end.
    for (const sx of [-1, 1]) {
      const [lx, lz] = P(sx * (W / 2 + 0.04), -L / 2);
      body.prism(lx, lz, e.y, e.y + C.lampHeight, 0.06, 0.05, 6, rail, rail);
      glow.prism(lx, lz, e.y + C.lampHeight, e.y + C.lampHeight + 0.34, 0.2, 0.2, 8, globe, globe, true);
    }
    const [ax, az] = P(-W / 2 - 0.1, -L / 2), [bx, bz] = P(W / 2 + 0.1, L / 2 + 0.1);
    game.world.collision.add(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
    signs.push({ e, at: P(0, L / 2 + 0.12) });
  }
  group.add(new THREE.Mesh(body.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })));
  group.add(new THREE.Mesh(glow.build(), markGlow(new THREE.MeshBasicMaterial({ vertexColors: true }), 'glow')));
  // The sign: a board above the closed end, readable from the open end and from behind.
  const signMat = markGlow(new THREE.MeshBasicMaterial({ map: signTexture(C), side: THREE.DoubleSide }), 'sign');
  const signGeo = new THREE.PlaneGeometry(W + 0.2, (W + 0.2) / 4);
  for (const { e, at } of signs) {
    const m = new THREE.Mesh(signGeo, signMat);
    m.position.set(at[0], e.y + H + 0.45, at[1]);
    m.rotation.y = e.angle;
    m.userData.noCastShadow = true;
    group.add(m);
  }
}

/** Steam vents: seeded spots in the roads next to junctions; a grate, sometimes a striped stack. */
function placeVents(S) {
  const L = game.world.layout;
  const rng = new Rng(S.seed);
  let tries = 0;
  while (vents.length < S.count && tries++ < S.count * 40) {
    const c = rng.int(L.col0, L.col1), r = rng.int(L.row0, L.row1);
    const dir = rng.int(0, 3);
    const d = rng.range(S.fromJunction[0], S.fromJunction[1]) * (dir < 2 ? 1 : -1);
    const lane = rng.range(-L.W * 0.3, L.W * 0.3);
    const stack = rng.chance(S.stackChance);
    if (!game.world.roads.isJunction(c, r)) continue;
    const ctr = L.crossingCentre(c, r);
    const x = ctr.x + (dir % 2 ? d : lane), z = ctr.z + (dir % 2 ? lane : d);
    if (!onRoad(x, z)) continue;
    if (vents.some((v) => Math.hypot(v.x - x, v.z - z) < S.minGap)) continue;
    vents.push({ x, z, y: game.world.heightAt(x, z), stack });
  }
  const gb = new GeoBuilder();
  const grate = hexToLinear(S.grateColor), a = hexToLinear(S.stackColors[0]), b = hexToLinear(S.stackColors[1]);
  for (const v of vents) {
    gb.prism(v.x, v.z, v.y + 0.01, v.y + 0.04, 0.6, 0.6, 10, grate, grate, true);
    if (!v.stack) continue;
    // An orange-and-white striped stack; the steam comes out of its top.
    for (let i = 0; i < 4; i++) gb.prism(v.x, v.z, v.y + i * 0.6, v.y + (i + 1) * 0.6, 0.32, 0.3, 10, i % 2 ? b : a, i % 2 ? b : a, i === 3);
    game.world.collision.add(v.x - 0.35, v.z - 0.35, v.x + 0.35, v.z + 0.35);
  }
  if (vents.length) group.add(new THREE.Mesh(gb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })));
}

/** Is (x, z) on a road piece of the city grid (not a block, lake or bridge edge)? */
function onRoad(x, z) {
  const piece = game.world.layout.pieceAt(x, z);
  return !!piece && isRoad(piece) && piece.kind !== KIND.CROSSING;
}

/** A soft round puff picture for the steam sprites. */
function puffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function buildPuffs(S) {
  const n = (S.puffs[game.qualityName] ?? S.puffs.medium) * S.active;
  const map = puffTexture();
  for (let i = 0; i < n; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: S.color, transparent: true, depthWrite: false, opacity: 0 }));
    sprite.visible = false;
    sprite.userData.noCastShadow = true;
    group.add(sprite);
    puffs.push({ sprite, vent: null, age: 0, life: 1, drift: 0 });
  }
}

function sendBlips() {
  if (!entrances.length) return;
  const C = cfg.subways;
  game.events.emit('map:blips', { id: 'subways', points: entrances.map((e) => ({ x: e.x, z: e.z, color: C.mapColor, icon: C.icon, group: 'subway', small: true })) });
}

export default {
  id: 'streetExtras',

  init(g) {
    game = g;
    cfg = g.config.has('streetExtras') ? g.config.get('streetExtras') : {};
    group = new THREE.Group();
    group.name = 'street-extras';
    g.scene.add(group);
    if (cfg.subways?.list?.length) { placeSubways(cfg.subways); buildSubways(cfg.subways); }
    if (cfg.steam?.count > 0) { placeVents(cfg.steam); buildPuffs(cfg.steam); }
    if (cfg.phoneBoxes?.count > 0) { phones = placePhoneBoxes(g.world, cfg.phoneBoxes); buildPhoneBoxes(g.world, group, phones, cfg.phoneBoxes); }
    offs = [g.events.on('game:ready', sendBlips)];
    sendBlips();
    if (entrances.length || vents.length) log.info(`streetExtras: ${entrances.length} subway entrances, ${vents.length} steam vents, ${puffs.length} puffs`);
  },

  get entrances() { return entrances; },
  get vents() { return vents; },
  get puffs() { return puffs; },
  get phones() { return phones; },

  update(dt) {
    if (!puffs.length) return;
    time += dt;
    const S = cfg.steam;
    const p = game.player?.position;
    if (!p) return;
    // Once a second: which vents are near enough to puff (the nearest `active` ones).
    scanTimer -= dt;
    if (scanTimer <= 0) {
      scanTimer = 1;
      activeVents = vents.map((v) => ({ v, d: Math.hypot(v.x - p.x, v.z - p.z) }))
        .filter((o) => o.d < S.showDistance).sort((a, b) => a.d - b.d).slice(0, S.active).map((o) => o.v);
    }
    puffs.forEach((f, i) => {
      f.age += dt;
      if (f.age >= f.life || !f.vent || !activeVents.includes(f.vent)) {
        // Start again on one of the active vents (spread over the pool), after a short delay.
        f.vent = activeVents.length ? activeVents[i % activeVents.length] : null;
        f.age = -Math.random() * S.life * 0.6;
        f.life = S.life * (0.75 + Math.random() * 0.5);
        f.drift = (Math.random() - 0.5) * 2;
        f.sprite.visible = false;
        return;
      }
      if (f.age < 0) return;
      const t = f.age / f.life;
      const v = f.vent;
      const base = v.stack ? 2.4 : 0.05;
      f.sprite.visible = true;
      f.sprite.position.set(v.x + f.drift * t * S.drift, v.y + base + t * S.rise, v.z + Math.sin(time + i) * 0.3 * t);
      f.sprite.scale.setScalar(S.size[0] + (S.size[1] - S.size[0]) * t);
      f.sprite.material.opacity = S.opacity * Math.sin(Math.PI * Math.min(1, t * 1.1));
    });
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    group?.removeFromParent();
    group?.traverse((o) => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); });
    group = null;
    entrances = []; vents = []; puffs = []; activeVents = []; phones = [];
    game?.events.emit('map:blips', { id: 'subways', points: [] });
  },
};
