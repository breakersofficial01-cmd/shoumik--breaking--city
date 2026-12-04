// Feature: arsenal (owner request 2026-12-04) — Shoumik's own war machines at Shoumik Villa.
//
//   tank    stands in the villa garage (VILLA_GARAGE, src/world/landmarks/villa.js; the garage
//           opens to a wide side gate). He gets in like any vehicle (E, the vehicles feature) and
//           it is his: no crime. While he drives it the turret turns to where the camera looks
//           (drag to look around) and Attack fires a shell (reload seconds between shots).
//   apache  the army attack helicopter on the villa's roof helipad (the helicopters feature parks
//           it there and flies it). While he flies it, holding Attack fires rockets from the wing
//           pods towards the middle of the screen.
// Shots: ./projectiles.js (explode like a grenade, set buildings alight). A crosshair shows in
// the middle of the screen while he is in one of them; the touch Attack button is shown in the
// helicopter too (event controls:armed).
// Numbers: data/villa.json → arsenal.
//
// Events  listens heli:entered, heli:exited, vehicle:entered / vehicle:exited (via game.player)
//         sends   controls:armed { on }, toast:show, explosion / crime:committed (./projectiles.js)
// Debug: BC.arsenal (tank, report(), fire()).

import * as THREE from 'three';
import { log, debugLine } from '../../core/debug.js';
import { acquireFleet } from '../../entities/vehicles/fleet.js';
import { buildTurretGeometry } from '../../entities/vehicles/modelsMilitary.js';
import { realTurret } from '../../entities/vehicles/realTurret.js';
import { VILLA_GARAGE } from '../../world/landmarks/villa.js';
import { Projectiles } from './projectiles.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let game = null;
let cfg = null;
let fleet = null;
let site = null;
let shots = null;
let tank = null;          // the villa tank (fleet vehicle) or null
let turret = null;        // { group, gun, geo, yaw, reload }
let armed = null;         // 'tank' | 'apache' | null
let rocketIn = 0;
let pod = 0;
let cross = null;
let offs = [];
const _dir = new THREE.Vector3();
const _p = {};

const toWorld = (x, z) => game.world.landmarks.toWorld(site, x, z);
const top = (x, z) => game.helicopters?.top ? game.helicopters.top(x, z) : game.world.heightAt(x, z);

// ------------------------------------------------------------------ the tank in the garage
function spawnTank() {
  const T = cfg.tank, G = VILLA_GARAGE.tank;
  const at = toWorld(G.x, G.z);
  const v = fleet.create(T.type, { x: at.x, z: at.z, heading: site.angle + G.heading });
  if (!v) return;
  v.tags.owned = true;       // his: no carjacking crime, never cleared away as an empty vehicle
  v.tags.villaTank = true;   // not moved to the street garage (vehicles feature)
  v.input.handbrake = true;
  tank = v;
  addTurret(v);
}

function addTurret(v) {
  const T = cfg.tank;
  const group = new THREE.Group();
  group.name = 'villa-tank-turret';
  // The owner's Drive tank: its hull has no turret, the turret is a separate model (shared helper).
  const R = realTurret(fleet.lib.real, v.T);
  if (R) {
    group.position.set(0, 0, R.ringZ);
    group.add(new THREE.Mesh(R.geometry, R.material));
    group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    v.mesh.add(group);
    // shared geometry / material (cached by realTurret): never disposed here
    turret = { group, gun: null, geo: null, reach: R.muzzle.z, muzzleY: R.muzzle.y, ringZ: R.ringZ, yaw: 0, reload: 0, wrecked: false };
    return;
  }
  // Fallback: the code-built turret (the Drive model did not load).
  const geo = buildTurretGeometry(v.T, { turretColor: T.turretColor, barrelColor: T.barrelColor });
  const tr = v.T.turret || {};
  group.position.set(0, tr.y ?? v.T.size[2], tr.z ?? 0);
  const mat = fleet.lib.material;
  group.add(new THREE.Mesh(geo.turret, mat));
  const gun = new THREE.Mesh(geo.barrel, mat);
  gun.position.set(0, geo.height * 0.5, (tr.length || 3.4) - (tr.back ?? 1.5) - 0.5);
  group.add(gun);
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  v.mesh.add(group);
  turret = {
    group, gun, geo, yaw: 0, reload: 0, wrecked: false,
    reach: gun.position.z + geo.muzzle, muzzleY: (tr.y ?? v.T.size[2]) + geo.height * 0.5, ringZ: tr.z ?? 0,
  };
}

function removeTank() {
  if (!tank) return;
  turret?.group.removeFromParent();
  turret?.geo?.turret.dispose();
  turret?.geo?.barrel.dispose();
  if (!tank.removed) fleet.remove(tank);
  tank = null;
  turret = null;
}

/** Keep one tank: in the garage while he is near the villa, back home after he left it far away. */
function keepTank() {
  const p = game.player.position;
  const home = toWorld(VILLA_GARAGE.tank.x, VILLA_GARAGE.tank.z);
  const dHome = Math.hypot(p.x - home.x, p.z - home.z);
  if (tank && (tank.removed || (tank.state === 'wreck' && tank.driver !== 'player'))) {
    // Destroyed: the wreck stays until he is far from it, then a new tank waits in the garage.
    if (tank.removed || Math.hypot(tank.x - p.x, tank.z - p.z) > cfg.forgetDistance) removeTank();
  }
  if (tank && tank.driver !== 'player' && !tank.removed) {
    const dTank = Math.hypot(tank.x - p.x, tank.z - p.z);
    const inGarage = Math.hypot(tank.x - home.x, tank.z - home.z) < 3;
    if ((inGarage && dHome > cfg.spawnDistance * 1.5) || dTank > cfg.forgetDistance) removeTank();
  }
  if (!tank && dHome < cfg.spawnDistance) spawnTank();
}

/** Where the camera looks: the first ground / roof point along its view, at least minAim from `from`. */
function aimPoint(from, range, out) {
  const cam = game.camera;
  cam.getWorldDirection(_dir);
  const o = cam.position;
  const skip = Math.hypot(from.x - o.x, from.y - o.y, from.z - o.z) + cfg.minAim;
  for (let t = skip; t < range + skip; t += 2) {
    const x = o.x + _dir.x * t, y = o.y + _dir.y * t, z = o.z + _dir.z * t;
    if (y <= top(x, z)) { out.x = x; out.y = y; out.z = z; return out; }
  }
  const t = range + skip;
  out.x = o.x + _dir.x * t; out.y = o.y + _dir.y * t; out.z = o.z + _dir.z * t;
  return out;
}

function tankUpdate(dt) {
  const v = tank, T = cfg.tank;
  if (!turret) return;
  if (v.state === 'wreck' && !turret.wrecked) {
    turret.wrecked = true;
    turret.group.traverse((o) => { if (o.isMesh) o.material = fleet.lib.wreckMaterial; });
  }
  turret.reload = Math.max(0, turret.reload - dt);
  if (v.driver !== 'player' || v.state === 'wreck') return;
  // The turret turns towards where the camera looks.
  const aim = aimPoint(v, T.range, _p);
  const want = wrap(Math.atan2(aim.x - v.x, aim.z - v.z) - v.heading);
  const d = wrap(want - turret.yaw);
  turret.yaw = wrap(turret.yaw + clamp(d, -T.turretTurn * dt, T.turretTurn * dt));
  turret.group.rotation.y = turret.yaw;
  if (!game.input.pressed.attack || game.paused) return;
  if (turret.reload > 0) { game.events.emit('toast:show', { key: 'arsenal.reload', seconds: 1 }); return; }
  turret.reload = T.reload;
  // Muzzle: the end of the barrel, along the turret's direction.
  const a = v.heading + turret.yaw;
  const from = {
    x: v.x + Math.sin(v.heading) * turret.ringZ + Math.sin(a) * turret.reach,
    z: v.z + Math.cos(v.heading) * turret.ringZ + Math.cos(a) * turret.reach,
    y: (v.y || 0) + turret.muzzleY,
  };
  // Fire straight along the turret, rising / falling to the aim point's height.
  const dist = Math.max(cfg.minAim, Math.hypot(aim.x - from.x, aim.z - from.z));
  const to = { x: from.x + Math.sin(a) * dist, z: from.z + Math.cos(a) * dist, y: aim.y };
  shots.fire(from, to, { kind: 'shell', speed: T.shellSpeed, blastRadius: T.blastRadius, blastDamage: T.blastDamage, owner: v });
  game.cameraRig?.shake?.(T.shake);
  v.vx -= Math.sin(a) * 0.6; v.vz -= Math.cos(a) * 0.6;   // a little recoil
}

// ------------------------------------------------------------------ the attack helicopter
function apacheUpdate(dt, h) {
  const A = cfg.apache;
  rocketIn = Math.max(0, rocketIn - dt);
  if (!game.input.held.attack || game.paused || h.state !== 'ok' || rocketIn > 0 || h.rpm < 0.5) return;
  rocketIn = A.rocketEvery;
  const from = h.localToWorld(A.pods[pod], {});   // wing pod [left, up, forward]
  pod = 1 - pod;
  const aim = aimPoint(h, A.range, _p);
  shots.fire(from, { ...aim }, { kind: 'rocket', speed: A.rocketSpeed, blastRadius: A.blastRadius, blastDamage: A.blastDamage, owner: h, smoke: A.smoke, flame: A.flame });
  game.cameraRig?.shake?.(A.shake);
}

// ------------------------------------------------------------------ armed: crosshair + Attack button
function setArmed(kind) {
  if (armed === kind) return;
  armed = kind;
  cross.hidden = !kind;
  game.events.emit('controls:armed', { on: !!kind });
  if (kind) game.events.emit('toast:show', { key: `arsenal.${kind}`, seconds: 4 });
}

function makeCrosshair() {
  const C = cfg.crosshair;
  const el = document.createElement('div');
  el.id = 'arsenal-cross';
  el.hidden = true;
  el.style.cssText = `position:absolute;left:50%;top:50%;width:${C.size}px;height:${C.size}px;margin:-${C.size / 2}px 0 0 -${C.size / 2}px;border:2px solid ${C.color};border-radius:50%;pointer-events:none;box-shadow:0 0 6px rgba(0,0,0,.6);z-index:5`;
  el.innerHTML = `<i style="position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:${C.color};border-radius:50%"></i>`;
  game.ui.appendChild(el);
  return el;
}

export default {
  id: 'arsenal',

  async init(g) {
    game = g;
    cfg = g.config.get('villa').arsenal;
    site = g.world.landmarks?.sites.find((s) => s.type === 'shoumikVilla') || null;
    if (!cfg || !site) { log.warn('arsenal: no Shoumik Villa (or data/villa.json → arsenal) — off'); return; }
    fleet = await acquireFleet(g);
    shots = new Projectiles({ game: g, fleet, top });
    cross = makeCrosshair();
    offs = [g.events.on('player:died', () => setArmed(null)), g.events.on('player:busted', () => setArmed(null))];
    g.arsenal = {
      get tank() { return tank; }, get turret() { return turret; }, get armed() { return armed; }, shots,
      report: () => ({ tank: !!tank, tankState: tank?.state, armed, fired: shots.fired, exploded: shots.exploded, flying: shots.list.length }),
    };
    log.info('arsenal ready (villa tank + attack helicopter)');
  },

  update(dt) {
    if (!site || !game.player) return;
    keepTank();
    const p = game.player;
    const heli = game.helicopters?.driving;
    let kind = null;
    if (tank && p.mode !== 'onFoot' && p.vehicle === tank && tank.state !== 'wreck') kind = 'tank';
    else if (heli && heli.type === cfg.apache.type) kind = 'apache';
    setArmed(p.dead ? null : kind);
    if (tank) tankUpdate(dt);
    if (kind === 'apache') apacheUpdate(dt, heli);
    shots.update(dt);
    debugLine('arsenal', `arsenal tank ${tank ? tank.state : '-'}${armed ? ` · armed ${armed}` : ''} · shots ${shots.list.length}`);
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    if (armed) setArmed(null);
    removeTank();
    shots?.dispose();
    cross?.remove();
    if (game) delete game.arsenal;
  },
};
