// Feature: planes (Roadmap 2 S10) — fly a small plane from the airport.
//
//   wait     planes stand by the airport hangars and on the Sonali Town apron (data/airport.json →
//            <field>.parking). A spot with a `type` holds a resident's plane (taking it = crime
//            'stealPlane', 2 stars, like carjacking); the `owned` spot of the nearest field holds
//            YOUR plane (bought in the plane shop at the airport, kind 'planes').
//            They only appear once that field has been built (airport:built) and Shoumik is near.
//   get in   stand by a plane → E (a short fade)
//   fly      ▲ / Shift = throttle up, ▼ / Ctrl = throttle down, Space = wheel brake, stick / W-S =
//            nose down / up, A-D = bank + turn (nose wheel on the ground) — plane.js
//   crash    hitting buildings / hangars / the fence / the ground too hard costs health; at 0 it
//            burns, then explodes (fleet.blast)
//   get out  E — only when stopped on the ground (not on a roof)
//   far view flying high pulls the camera back, the view grows, far chunks are simple and the
//            chunks ahead are built first (src/entities/aircraft/farView.js, data/planes.json)
//
// Events  listens input:action, plane:grant { type }, airport:built { id }, vehicle:forceExit,
//                 player:busted, player:died
//         sends   plane:entered { id, type, stolen }  plane:exited { id, type }  plane:crash { speed }
//                 plane:exploded { x, z }  crime:committed { type: 'stealPlane' }
//                 prompt:show / prompt:hide  controls:mode { mode: 'plane' }  player:action
//                 player:teleport  toast:show  explosion (via fleet.blast)

import { log, debugLine } from '../../core/debug.js';
import { pickName } from '../../ui/i18n.js';
import { acquireRider } from '../../entities/transit/rider.js';
import { buildPlaneModel, disposePlaneModel, loadPlaneGlb } from '../../entities/aircraft/planeModels.js';
import { makeTop } from '../../entities/aircraft/obstacles.js';
import { FarView } from '../../entities/aircraft/farView.js';
import { padFrame } from '../../entities/aircraft/frame.js';
import { Plane } from './plane.js';
import { PlaneHud } from './hud.js';
import * as THREE from 'three';

let game = null;
let cfg = null;
let fields = [];        // { id, frame, spots: [{ x, z, heading, type?, owned?, plane, gone }] }
let planes = [];
let root = null;
let top = null;
let far = null;
let driving = null;
let offs = [];
let nextId = 1;
let promptKey = null;
let hud = null;
let tipShown = false;
const _s = {};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function setPrompt(key, vars) {
  const id = key ? key + JSON.stringify(vars || '') : null;
  if (id === promptKey) return;
  promptKey = id;
  if (key) game.events.emit('prompt:show', { id: 'plane', key, vars });
  else game.events.emit('prompt:hide', { id: 'plane' });
  // E belongs to us while a "get in" prompt shows (the vehicles feature ignores it).
  if (key && key !== 'plane.exit') game.transitPrompt = 'plane';
  else if (game.transitPrompt === 'plane') game.transitPrompt = null;
}

/** The parking spots of the airport and Sonali Town in world metres. */
function planFields() {
  const A = game.config.get('airport');
  const out = [];
  for (const key of ['airport', 'town']) {
    const F = A?.[key];
    const frame = F && padFrame(game.world, F.padId, F.angle);
    if (!frame) continue;
    const spots = (F.parking || []).map((p) => ({ ...frame.toWorld(p.x, p.z), heading: frame.heading(p.heading), type: p.type || null, owned: !!p.owned, plane: null, gone: false }));
    out.push({ id: key, frame, spots, built: false });
  }
  return out;
}

function spawn(type, at, tags = {}) {
  const T = cfg.types[type];
  if (!T) return null;
  const pl = new Plane(nextId++, type, T, cfg.physics, buildPlaneModel(type, T));
  pl.tags = { ...tags };
  pl.place(at.x, game.world.heightAt(at.x, at.z), at.z, at.heading);
  root.add(pl.mesh);
  pl.target = game.targets.add({
    kind: 'plane', bleeds: false, x: pl.x, y: pl.y + 1.2, z: pl.z, r: 2.4, h: 2.2, owner: pl, priority: -0.6,
    onHit: (info) => { damage(pl, (info.damage || 0) * (info.kind === 'bullet' ? 1 : 0.6)); return pl.state === 'ok' ? 'hit' : 'killed'; },
  });
  planes.push(pl);
  // A real model (when a CC0 plane is added to data/assets.json and types.<id>.model): swap it in.
  loadPlaneGlb(game, T.model).then((glb) => {
    if (!glb || pl.removed) return;
    pl.m.body.visible = false;
    pl.mesh.add(glb.obj);
    if (glb.prop) { pl.m.prop.visible = false; pl.m.prop = glb.prop; }
  });
  return pl;
}

function remove(pl) {
  pl.removed = true;
  game.targets.remove(pl.target);
  if (pl.dyn) { game.world.collision.dynamic.delete(pl.dyn); pl.dyn = null; }
  if (pl.tags.spot && pl.tags.spot.plane === pl) pl.tags.spot.plane = null;
  disposePlaneModel(pl.m);
  planes.splice(planes.indexOf(pl), 1);
}

const ownedOut = (i) => planes.some((pl) => pl.tags.owned === i);
const spotFree = (s) => !planes.some((pl) => Math.hypot(pl.x - s.x, pl.z - s.z) < 7);

/** Residents wait on their spots near him; his own plane on the owned spot of the nearest field. */
function tidy() {
  const p = game.player.position;
  const show = cfg.showDistance;
  let nearest = null, nearestD = show;
  for (const f of fields) {
    if (!f.built) continue;
    const d = Math.hypot(f.frame.cx - p.x, f.frame.cz - p.z);
    if (d < nearestD) { nearestD = d; nearest = f; }
    for (const s of f.spots) {
      if (!s.type) continue;
      if (d < show && !s.plane && !s.gone && spotFree(s)) s.plane = spawn(s.type, s, { field: f.id, spot: s, resident: true });
      else if (d > show * 1.4 && s.plane && !s.plane.tags.moved) remove(s.plane);
    }
  }
  const owned = game.save.data.owned.planes || [];
  const spot = nearest?.spots.find((s) => s.owned);
  if (spot && owned.length && !spot.plane && spotFree(spot)) {
    const i = owned.findIndex((_, k) => !ownedOut(k));
    if (i >= 0) spot.plane = spawn(owned[i].type, spot, { field: nearest.id, spot, owned: i });
  }
  for (const pl of [...planes]) {
    if (pl === driving) continue;
    const d = Math.hypot(pl.x - p.x, pl.z - p.z);
    if (pl.tags.owned != null && !pl.tags.moved && d > show * 1.4) remove(pl);
    else if (pl.tags.moved && d > show * 2.5) {
      if (pl.tags.resident && pl.tags.spot) pl.tags.spot.gone = true; // stolen and left somewhere
      remove(pl);
    }
  }
}

function nearbyPlane() {
  const p = game.player.position;
  let best = null, bestD = cfg.enter.range;
  for (const pl of planes) {
    if (pl.driver || pl.state !== 'ok' || !pl.grounded || Math.abs(pl.y - p.y) > 3) continue;
    const d = pl.distanceTo(p.x, p.z);
    if (d < bestD) { bestD = d; best = pl; }
  }
  return best;
}

function enter(pl) {
  const g = game, p = g.player;
  const stolen = !!pl.tags.resident && !pl.tags.stolen;
  if (stolen) {
    pl.tags.stolen = true;
    g.events.emit('crime:committed', { type: 'stealPlane', x: pl.x, z: pl.z });
  }
  driving = pl;
  pl.driver = 'player';
  pl.tags.moved = true;
  if (pl.tags.spot?.plane === pl) pl.tags.spot.plane = null;
  p.deck = null;
  p.mode = 'vehicle';
  p.vehicle = pl;
  p.velocity.x = p.velocity.y = p.velocity.z = 0;
  p.grounded = true;
  if (p.model) p.model.visible = false; // a small closed cockpit: he would poke out when it banks
  g.events.emit('player:action', { name: 'sit' });
  g.events.emit('controls:mode', { mode: 'plane' });
  g.cameraRig.setTarget(pl, 'plane', true, pl.T.camera || 1);
  setPrompt(null);
  seatPlayer();
  if (!tipShown) { tipShown = true; g.events.emit('toast:show', { key: 'plane.tip' }); }
  g.events.emit('plane:entered', { id: pl.id, type: pl.type, stolen });
}

function exit(at) {
  const g = game, pl = driving;
  if (!pl) return;
  driving = null;
  pl.driver = null;
  pl.input.pitch = pl.input.turn = pl.input.throttle = 0;
  pl.input.brake = false;
  const p = g.player;
  p.mode = 'onFoot';
  p.vehicle = null;
  if (p.model) p.model.visible = true;
  g.events.emit('player:action', { name: 'sit', on: false });
  g.events.emit('controls:mode', { mode: 'onFoot' });
  g.events.emit('player:teleport', at);
  far.reset();
  g.events.emit('plane:exited', { id: pl.id, type: pl.type });
}

/** A free spot on the ground near (x, z) (spiral search). */
function freeSpot(x, z) {
  const col = game.world.collision;
  for (let r = 0; r <= 40; r += 2) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (!col.isBlocked(px, pz, 0.5)) return { x: px, z: pz };
      if (r === 0) break;
    }
  }
  return { x, z };
}

/** Where he steps out (left of the cockpit), or null when not on the ground. */
function exitSpot(pl) {
  if (Math.abs(pl.y - game.world.heightAt(pl.x, pl.z)) > cfg.enter.groundTolerance) return null;
  const side = pl.localToWorld([3.2, 0, 0.8], _s);
  return { ...freeSpot(side.x, side.z), heading: pl.heading };
}

/** Busted / wasted / forced out in the air: down to the ground under the plane. */
function forceOut() {
  if (!driving) return;
  exit({ ...freeSpot(driving.x + 4, driving.z), heading: driving.heading });
}

function seatPlayer() {
  const pl = driving, p = game.player;
  pl.localToWorld(pl.T.seat || [0.3, 0.9, 0.8], _s);
  p.position.x = _s.x; p.position.y = _s.y; p.position.z = _s.z;
  p.heading = pl.heading;
  p.speed = 0;
}

function onAction() {
  const g = game;
  if (g.paused || g.player.dead) return;
  const rider = acquireRider(g);
  if (rider.fading) return;
  if (driving) {
    if (!driving.grounded || driving.speed > cfg.enter.exitMaxSpeed) { g.events.emit('toast:show', { key: 'plane.stopFirst' }); return; }
    const at = exitSpot(driving);
    if (!at) { g.events.emit('toast:show', { key: 'heli.notHere' }); return; }
    exit(at);
    return;
  }
  if (g.player.mode !== 'onFoot' || g.ride) return;
  const pl = nearbyPlane();
  if (pl) rider.fadeThen(() => { if (!pl.removed && !pl.driver && game.player.mode === 'onFoot') enter(pl); });
}

function flyInput(pl) {
  const input = game.input;
  const y = Math.abs(input.move.y) > 0.15 ? clamp(input.move.y, -1, 1) : 0;
  pl.input.pitch = cfg.invertPitch ? y : -y;    // stick down / S = nose up
  pl.input.turn = Math.abs(input.move.x) > 0.15 ? clamp(input.move.x, -1, 1) : 0;
  const up = input.held.sprint || input.held.up, down = input.held.down;
  pl.input.throttle = (up ? 1 : 0) - (down ? 1 : 0);
  pl.input.brake = !!input.held.jump;
}

function damage(pl, hp) {
  if (pl.state !== 'ok' || hp <= 0) return;
  pl.health -= hp;
  if (pl.health > 0) return;
  pl.state = 'burning';
  pl.burn = cfg.physics.burnSeconds;
  if (pl === driving) game.events.emit('toast:show', { key: 'plane.fire' });
  if (pl.tags.resident && pl.tags.spot) pl.tags.spot.gone = true;
}

function explode(pl) {
  const P = cfg.physics;
  if (pl === driving) forceOut();
  game.fleet?.blast(pl.x, pl.y + 1.2, pl.z, P.explodeRadius, P.explodeDamage, 'player');
  game.events.emit('plane:exploded', { x: pl.x, z: pl.z });
  remove(pl);
}

function effects(pl, dt) {
  const fx = game.fleet?.fx;
  if (!fx) return;
  const smoke = pl.state === 'burning' || pl.health < pl.T.health * 0.35;
  const nose = pl.localToWorld([0, 1.3, pl.T.length * 0.35], _s);
  if (smoke && Math.random() < dt * 12) fx.emit('smoke', { x: nose.x, y: nose.y, z: nose.z, vx: 0, vy: 2, vz: 0, life: 2.2, size: [0.8, 3], color: '#3a3a3a' });
  if (pl.state === 'burning' && Math.random() < dt * 18) fx.emit('fire', { x: nose.x, y: nose.y, z: nose.z, vx: 0, vy: 1.5, vz: 0, life: 0.7, size: [1, 0.4], color: '#ff8a2a' });
}

/** People and cars bump into a plane standing on the ground. */
function groundCircle(pl) {
  const on = pl.grounded && pl.speed < 6;
  if (on && !pl.dyn) { pl.dyn = { x: pl.x, z: pl.z, r: 2.0, owner: pl }; game.world.collision.dynamic.add(pl.dyn); }
  else if (!on && pl.dyn) { game.world.collision.dynamic.delete(pl.dyn); pl.dyn = null; }
  if (pl.dyn) { pl.dyn.x = pl.x; pl.dyn.z = pl.z; }
}

export default {
  id: 'planes',

  init(g) {
    game = g;
    cfg = g.config.get('planes');
    root = new THREE.Group();
    root.name = 'planes';
    g.scene.add(root);
    fields = planFields();
    top = makeTop(g.world, cfg.obstacles, []);
    far = new FarView(g, cfg.farView, g.config.get('camera').plane);
    hud = new PlaneHud(g);
    if (!g.save.data.owned.planes) g.save.data.owned.planes = [];
    offs = [
      g.events.on('input:action', onAction),
      g.events.on('airport:built', ({ id }) => { const f = fields.find((x) => x.id === id); if (f) f.built = true; }),
      g.events.on('plane:grant', ({ type }) => {
        if (!cfg.types[type]) return log.warn(`plane:grant — unknown plane "${type}"`);
        g.save.data.owned.planes.push({ type });
        g.save.flush();
        g.events.emit('toast:show', { key: 'plane.bought', vars: { plane: pickName(cfg.types[type].name) } });
      }),
      g.events.on('vehicle:forceExit', forceOut),
      g.events.on('player:busted', forceOut),
      g.events.on('player:died', forceOut),
    ];
    g.planes = {
      get list() { return planes; }, get fields() { return fields; }, get driving() { return driving; },
      get farView() { return far; },
      top: (x, z) => top(x, z),
      spawn: (type, at) => spawn(type, at, { moved: true }),
      enter: (pl) => enter(pl),
      exitSpot: () => (driving ? exitSpot(driving) : null),
      damage: (pl, hp) => damage(pl, hp),
    };
    log.info(`planes: ${Object.keys(cfg.types).length} types, ${fields.reduce((n, f) => n + f.spots.length, 0)} parking spots (${fields.map((f) => f.id).join(', ')})`);
  },

  update(dt) {
    if (!game.player) return;
    tidy();
    if (driving && (game.player.mode !== 'vehicle' || game.player.vehicle !== driving)) { // thrown out
      if (game.player.model) game.player.model.visible = true;
      driving = null;
      far.reset();
    }
    if (driving && !game.paused) flyInput(driving);
    const P = cfg.physics;
    for (const pl of [...planes]) {
      if (pl.removed) continue;
      if (pl === driving || pl.speed > 0 || pl.rpm > 0 || !pl.grounded || pl.state !== 'ok') {
        const hit = pl.update(dt, top);
        const wall = hit.wall > P.crashSpeed ? hit.wall - P.crashSpeed : 0;
        const land = hit.land > P.landCrashSpeed ? hit.land - P.landCrashSpeed : 0;
        if (wall + land > 0) {
          damage(pl, (wall + land) * P.damagePerSpeed);
          if (pl === driving) {
            game.cameraRig.shake?.(Math.min(1, (wall + land) / 15));
            game.events.emit('plane:crash', { id: pl.id, speed: wall + land });
            game.events.emit('toast:show', { key: 'plane.crash' });
          }
        }
        if (pl.state === 'burning') {
          pl.burn -= dt;
          if (pl.burn <= 0 || (pl.grounded && pl.speed < 1 && pl.burn < P.burnSeconds - 1.5)) { explode(pl); continue; }
        }
      } else {
        pl.time += dt;
        pl.sync(dt);
      }
      pl.target.x = pl.x; pl.target.y = pl.y + 1.2; pl.target.z = pl.z;
      groundCircle(pl);
      effects(pl, dt);
    }
    if (driving) seatPlayer();
    far.update(dt, driving);
    if (driving) setPrompt(driving.grounded && driving.speed <= cfg.enter.exitMaxSpeed && exitSpot(driving) ? 'plane.exit' : null);
    else if (game.player.mode === 'onFoot' && !game.ride) {
      const pl = nearbyPlane();
      if (pl) setPrompt(pl.tags.resident && !pl.tags.stolen ? 'plane.steal' : 'plane.enter', { plane: pickName(pl.T.name) });
      else setPrompt(null);
    } else setPrompt(null);
    hud.update(dt, driving);
    debugLine('plane', driving
      ? `plane ${driving.type} ${driving.speed.toFixed(1)} m/s thr ${(driving.throttle * 100).toFixed(0)}% alt ${(driving.y - game.world.heightAt(driving.x, driving.z)).toFixed(0)} m pitch ${driving.pitch.toFixed(2)} hp ${driving.health.toFixed(0)}${driving.stalled ? ' STALL' : ''}`
      : `planes ${planes.length}`);
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    if (driving) forceOut();
    setPrompt(null);
    for (const pl of [...planes]) remove(pl);
    far?.reset();
    root?.removeFromParent();
    hud?.dispose();
    fields = [];
  },
};
