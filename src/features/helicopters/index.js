// Feature: helicopters (Roadmap 2 S9) — fly a helicopter over Breaking City.
//
//   towers   four glass "sky towers" (landmark 'heliTower', data/places.json) with two H pads on
//            the roof (towers.js). A resident's helicopter waits on pad 1; YOUR helicopter (bought in
//            the helicopter shop, kind 'helicopters') waits on pad 2 of the tower you go up.
//   lift     the yellow ring in front of the lobby → E → short fade → on the roof (the roof is a
//            walkable deck: game.player.deck); the ring by the roof lift room takes him down again
//   get in   stand by a helicopter → E (a short fade). Taking a resident's one = crime
//            'stealHelicopter' (2 stars), like carjacking.
//   fly      stick / W-S = forward / back, A-D = turn, ▲ / Space = up, ▼ / Shift / Ctrl = down
//            (heli.js); hitting a building hard damages it; at 0 health it burns, then explodes.
//   get out  E — when landed on the ground, a helipad or (2026-12-04) the flat roof of ANY ordinary
//            city building: he steps out onto the roof (a walkable deck); E on that roof away from
//            the helicopter = take the stairs down to the street (short fade)
//   villa    (owner request 2026-12-04) Shoumik Villa's roof is a helipad too: his army attack
//            helicopter (type 'apache', no crime to fly it) waits there; its lift door is on the
//            right side of the house. The Apache's rockets are fired by the arsenal feature.
//   far view flying high pulls the camera back, the view distance grows and far chunks are simple
//            (world.setViewBoost, data/helicopters.json → farView)
//
// Events  listens input:action, heli:grant { type }, vehicle:forceExit, player:busted, player:died,
//                 game:ready
//         sends   heli:entered { id, type, stolen }  heli:exited { id, type }  heli:crash { speed }
//                 heli:exploded { x, z }  crime:committed { type: 'stealHelicopter' }
//                 prompt:show / prompt:hide  map:blips { id: 'helipads' }  controls:mode { mode: 'flying' }
//                 player:action  player:teleport { …, deck }  toast:show  explosion (via fleet.blast)

import { log, debugLine } from '../../core/debug.js';
import { t, pickName, formatNumber } from '../../ui/i18n.js';
import { acquireRider } from '../../entities/transit/rider.js';
import { Helicopter } from './heli.js';
import { buildHeliModel, disposeHeliModel } from './model.js';
import { loadHeliGlb } from '../../entities/helicopters/glbHeli.js';
import { makeTop } from '../../entities/aircraft/obstacles.js';
import { planTowers, buildRings, liftAt } from './towers.js';
import { FarView } from '../../entities/aircraft/farView.js';
import * as THREE from 'three';

let game = null;
let cfg = null;
let towers = [];
let helis = [];
let root = null;
let rings = null;
let top = null;
let far = null;
let driving = null;
let offs = [];
let nextId = 1;
let promptKey = null;
let hud = null;
let hudTimer = 0;
const _s = {};
const SEAT = [-0.42, 0.62, 0.75]; // pilot seat: right-hand side of the cabin (x = LEFT)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function setPrompt(key, vars) {
  const id = key ? key + JSON.stringify(vars || '') : null;
  if (id === promptKey) return;
  promptKey = id;
  if (key) game.events.emit('prompt:show', { id: 'heli', key, vars });
  else game.events.emit('prompt:hide', { id: 'heli' });
  // E belongs to us while one of our "get in / lift" prompts shows (the vehicles feature ignores it).
  if (key && key !== 'heli.exit') game.transitPrompt = 'heli';
  else if (game.transitPrompt === 'heli') game.transitPrompt = null;
}

function spawn(type, at, tags = {}) {
  const T = cfg.types[type];
  if (!T) return null;
  const h = new Helicopter(nextId++, type, T, cfg.physics, buildHeliModel(type, T));
  h.tags = { ...tags };
  if (T.seat) h.seat = T.seat;   // code-built only types (2026-12-04: the Apache)
  h.place(at.x, at.y, at.z, at.heading);
  h.grounded = at.y <= top(at.x, at.z) + 0.1; // placed in the air: it sinks down (no pilot)
  root.add(h.mesh);
  h.target = game.targets.add({
    kind: 'helicopter', bleeds: false, x: h.x, y: h.y + 1.4, z: h.z, r: 2.2, h: 2.4, owner: h, priority: -0.6,
    onHit: (info) => { damage(h, (info.damage || 0) * (info.kind === 'bullet' ? 1 : 0.6)); return h.state === 'ok' ? 'hit' : 'killed'; },
  });
  helis.push(h);
  // The real model (streamed after the start): hide the code-built body and rotors, spin the real ones.
  loadHeliGlb(game, T.model, T.colors, `heli-${type}`).then((glb) => {
    if (!glb || h.removed) return;
    const m = h.m;
    m.body.visible = m.rotor.visible = m.tail.visible = false;
    h.mesh.add(glb.obj);
    if (glb.rotor) { m.rotor = glb.rotor; m.blur.position.y = glb.rotor.position.y + 0.06; }
    if (glb.tail) m.tail = glb.tail;
    h.seat = T.seatGlb || null;
  });
  return h;
}

function remove(h) {
  h.removed = true;
  game.targets.remove(h.target);
  if (h.dyn) { game.world.collision.dynamic.delete(h.dyn); h.dyn = null; }
  disposeHeliModel(h.m);
  helis.splice(helis.indexOf(h), 1);
}

const padFree = (pad) => !helis.some((h) => Math.hypot(h.x - pad.x, h.z - pad.z) < 6);
const ownedOut = (i) => helis.some((h) => h.tags.owned === i);

/** Residents wait on pad 1 of every tower near him; his own helicopter on pad 2 of the nearest. */
function tidy() {
  const p = game.player.position;
  const show = cfg.showDistance;
  let nearest = null, nearestD = show;
  for (const tw of towers) {
    const d = Math.hypot(tw.cx - p.x, tw.cz - p.z);
    if (d < nearestD) { nearestD = d; nearest = tw; }
    if (d < show && !tw.residentGone && !tw.resident && padFree(tw.pads[0])) {
      const list = cfg.residents;
      const type = tw.residentType || list[towers.indexOf(tw) % list.length];
      tw.resident = spawn(type, { ...tw.pads[0], y: tw.roofY }, { tower: tw, resident: true, own: !!tw.own });
    } else if (d > show * 1.4 && tw.resident && !tw.resident.tags.moved && tw.resident !== driving) {
      remove(tw.resident);
      tw.resident = null;
    }
    // His own (villa) helicopter comes back home while he is far away (2026-12-04).
    if (tw.own && tw.residentGone && !tw.resident && d > show * 1.4) tw.residentGone = false;
  }
  const owned = game.save.data.owned.helicopters || [];
  if (nearest && owned.length) {
    const i = owned.findIndex((_, k) => !ownedOut(k));
    if (i >= 0 && padFree(nearest.pads[1])) spawn(owned[i].type, { ...nearest.pads[1], y: nearest.roofY }, { tower: nearest, owned: i });
  }
  for (const h of [...helis]) {
    if (h === driving) continue;
    const d = Math.hypot(h.x - p.x, h.z - p.z);
    if (h.tags.owned != null && !h.tags.moved && d > show * 1.4) remove(h);       // waits at the next tower
    else if (h.tags.moved && d > show * 2.5) {
      if (h.tags.resident && h.tags.tower) { h.tags.tower.resident = null; h.tags.tower.residentGone = true; }
      remove(h);
    }
  }
}

/** The helicopter he could get into, or null. */
function nearbyHeli() {
  const p = game.player.position;
  let best = null, bestD = cfg.enter.range;
  for (const h of helis) {
    if (h.driver || h.state !== 'ok' || Math.abs(h.y - p.y) > 3) continue;
    const d = h.distanceTo(p.x, p.z);
    if (d < bestD) { bestD = d; best = h; }
  }
  return best;
}

function enter(h) {
  const g = game, p = g.player;
  const stolen = !!h.tags.resident && !h.tags.own && !h.tags.stolen;
  if (stolen) {
    h.tags.stolen = true;
    g.events.emit('crime:committed', { type: 'stealHelicopter', x: h.x, z: h.z });
  }
  driving = h;
  h.driver = 'player';
  h.tags.moved = true;
  p.deck = null;
  p.mode = 'vehicle';
  p.vehicle = h;
  p.velocity.x = p.velocity.y = p.velocity.z = 0;
  p.grounded = true;
  g.events.emit('player:action', { name: 'sit' });
  g.events.emit('controls:mode', { mode: 'flying' });
  g.cameraRig.setTarget(h, h.T.cameraMode || 'flying', true, h.T.camera || 1); // the Apache: 'gunship' (data/camera.json)
  setPrompt(null);
  seatPlayer();
  g.events.emit('heli:entered', { id: h.id, type: h.type, stolen });
}

/** Step out to `at` ({ x, z, heading, deck? }). */
function exit(at) {
  const g = game, h = driving;
  if (!h) return;
  driving = null;
  h.driver = null;
  h.input.forward = h.input.turn = h.input.lift = 0;
  const p = g.player;
  p.mode = 'onFoot';
  p.vehicle = null;
  g.events.emit('player:action', { name: 'sit', on: false });
  g.events.emit('controls:mode', { mode: 'onFoot' });
  g.events.emit('player:teleport', at);
  far.reset();
  g.events.emit('heli:exited', { id: h.id, type: h.type });
}

/** The helipad tower whose roof the helicopter stands on, or null. */
function towerUnder(h) {
  return towers.find((tw) => {
    const f = tw.footprint;
    return h.x >= f.x0 && h.x <= f.x1 && h.z >= f.z0 && h.z <= f.z1 && Math.abs(h.y - tw.roofY) < 0.8;
  }) || null;
}

/** A free spot on the street near (x, z) (spiral search out to maxR metres). */
function freeSpot(x, z, maxR = 40) {
  const col = game.world.collision;
  for (let r = 0; r <= maxR; r += 2) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (!col.isBlocked(px, pz, 0.5)) return { x: px, z: pz };
      if (r === 0) break;
    }
  }
  return { x, z };
}

/**
 * 2026-12-04: the ordinary city building whose flat roof the helicopter stands on, as a walkable
 * deck { x0, z0, x1, z1, y, exit (street spot below), roof: true }; null = not on a roof.
 * (Buildings: world.layout piece content, the same boxes the city and makeTop() use.)
 */
function roofUnder(h) {
  const p = game.world.layout.pieceAt(h.x, h.z);
  for (const b of p?.content?.buildings || []) {
    if (h.x < b.x0 || h.x > b.x1 || h.z < b.z0 || h.z > b.z1) continue;
    const y = (p.y || 0) + b.h;
    if (Math.abs(h.y - (y + cfg.obstacles.roofExtra)) > cfg.enter.roofTolerance) continue;
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const exit = freeSpot(cx, cz, Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2 + 30);
    return { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, y, exit, roof: true };
  }
  return null;
}

/** Where he steps out: beside the cabin on a helipad / building roof or on the ground; null = not here. */
function exitSpot(h) {
  const tw = towerUnder(h);
  const side = h.localToWorld([-2.8, 0, 0.5], _s);
  const deck = tw ? tw.deck : roofUnder(h);
  if (deck) {
    const m = Math.min(1, (deck.x1 - deck.x0) / 2 - 0.1, (deck.z1 - deck.z0) / 2 - 0.1);
    return { x: clamp(side.x, deck.x0 + m, deck.x1 - m), z: clamp(side.z, deck.z0 + m, deck.z1 - m), heading: h.heading, deck };
  }
  if (Math.abs(h.y - game.world.heightAt(h.x, h.z)) > cfg.enter.groundTolerance) return null;
  return { ...freeSpot(side.x, side.z), heading: h.heading };
}

/** Busted / wasted / forced out in the air: down to the street under the helicopter. */
function forceOut() {
  if (!driving) return;
  const tw = towerUnder(driving);
  if (tw) exit({ x: tw.liftStreet.x, z: tw.liftStreet.z, heading: tw.liftStreet.heading });
  else exit({ ...freeSpot(driving.x, driving.z), heading: driving.heading });
}

function seatPlayer() {
  const h = driving, p = game.player;
  h.localToWorld(h.seat || SEAT, _s);
  p.position.x = _s.x; p.position.y = _s.y + (h.mesh.position.y - h.y); p.position.z = _s.z;
  p.heading = h.heading;
  p.speed = 0;
}

function onAction() {
  const g = game;
  if (g.paused || g.player.dead) return;
  const rider = acquireRider(g);
  if (rider.fading) return;
  if (driving) {
    if (!driving.grounded || driving.speed > cfg.enter.exitMaxSpeed) { g.events.emit('toast:show', { key: 'heli.landFirst' }); return; }
    const at = exitSpot(driving);
    if (!at) { g.events.emit('toast:show', { key: 'heli.notHere' }); return; }
    exit(at);
    return;
  }
  if (g.player.mode !== 'onFoot' || g.ride) return;
  const roof = g.player.deck?.roof ? g.player.deck : null;
  if (roof && !nearbyHeli()) {
    // 2026-12-04: on an ordinary building's roof — take the stairs down to the street.
    rider.fadeThen(() => g.events.emit('player:teleport', { x: roof.exit.x, z: roof.exit.z, heading: g.player.heading }));
    return;
  }
  const lift = liftAt(towers, g.player.position, cfg.towers.liftRange);
  if (lift) {
    const tw = lift.tower;
    rider.fadeThen(() => {
      if (lift.up) g.events.emit('player:teleport', { ...tw.liftRoof, deck: tw.deck });
      else g.events.emit('player:teleport', { ...tw.liftStreet });
    });
    return;
  }
  const h = nearbyHeli();
  if (h) rider.fadeThen(() => { if (!h.removed && !h.driver && game.player.mode === 'onFoot') enter(h); });
}

function flyInput(h) {
  const input = game.input;
  h.input.forward = Math.abs(input.move.y) > 0.15 ? clamp(input.move.y, -1, 1) : 0;
  h.input.turn = Math.abs(input.move.x) > 0.15 ? clamp(input.move.x, -1, 1) : 0;
  const up = input.held.jump || input.held.up, down = input.held.sprint || input.held.down;
  h.input.lift = (up ? 1 : 0) - (down ? 1 : 0);
}

/** Health → smoke / fire; 0 → burning, then it explodes. */
function damage(h, hp) {
  if (h.state !== 'ok' || hp <= 0) return;
  h.health -= hp;
  if (h.health > 0) return;
  h.state = 'burning';
  h.burn = cfg.physics.burnSeconds;
  if (h === driving) game.events.emit('toast:show', { key: 'heli.fire' });
  if (h.tags.resident && h.tags.tower) h.tags.tower.residentGone = true;
}

function explode(h) {
  const P = cfg.physics;
  if (h === driving) forceOut();
  game.fleet?.blast(h.x, h.y + 1.5, h.z, P.explodeRadius, P.explodeDamage, 'player');
  game.events.emit('heli:exploded', { x: h.x, z: h.z });
  if (h.tags.tower?.resident === h) h.tags.tower.resident = null;
  remove(h);
}

function effects(h, dt) {
  const fx = game.fleet?.fx;
  if (!fx) return;
  const smoke = h.state === 'burning' || h.health < h.T.health * 0.35;
  if (smoke && Math.random() < dt * 12) fx.emit('smoke', { x: h.x, y: h.y + 2.6, z: h.z, vx: 0, vy: 2, vz: 0, life: 2.2, size: [1, 3.5], color: '#3a3a3a' });
  if (h.state === 'burning' && Math.random() < dt * 18) fx.emit('fire', { x: h.x, y: h.y + 2.2, z: h.z, vx: 0, vy: 1.5, vz: 0, life: 0.7, size: [1.2, 0.4], color: '#ff8a2a' });
}

/** People and cars bump into a helicopter standing on the street. */
function groundCircle(h) {
  const onStreet = h.grounded && Math.abs(h.y - game.world.heightAt(h.x, h.z)) < 1;
  if (onStreet && !h.dyn) { h.dyn = { x: h.x, z: h.z, r: 2.4, owner: h }; game.world.collision.dynamic.add(h.dyn); }
  else if (!onStreet && h.dyn) { game.world.collision.dynamic.delete(h.dyn); h.dyn = null; }
  if (h.dyn) { h.dyn.x = h.x; h.dyn.z = h.z; }
}

function blips() {
  game.events.emit('map:blips', {
    id: 'helipads',
    points: towers.map((tw) => ({ id: tw.id, x: tw.liftStreet.x, z: tw.liftStreet.z, label: tw.name, icon: '🚁', group: 'helipads', color: cfg.mapColor, routeable: true })),
  });
}

function updateHud(dt) {
  const show = !!driving;
  if (hud.hidden === show) hud.hidden = !show;
  if (!show) return;
  hudTimer -= dt;
  if (hudTimer > 0) return;
  hudTimer = 0.15;
  const alt = Math.max(0, driving.y - game.world.heightAt(driving.x, driving.z));
  hud.querySelector('.drive-name').textContent = `🚁 ${pickName(driving.T.name)}`;
  hud.querySelector('.drive-speed').textContent = t('vehicle.speed', { speed: formatNumber(Math.round(driving.speed * 3.6)) });
  hud.querySelector('.heli-alt').textContent = t('heli.alt', { alt: formatNumber(Math.round(alt)) });
  const hp = Math.max(0, driving.health / driving.T.health);
  hud.querySelector('.heli-hp').style.width = `${Math.round(hp * 100)}%`;
}

export default {
  id: 'helicopters',

  init(g) {
    game = g;
    cfg = g.config.get('helicopters');
    root = new THREE.Group();
    root.name = 'helicopters';
    g.scene.add(root);
    towers = planTowers(g.world, cfg, g.config.get('landmarks'));
    top = makeTop(g.world, cfg.obstacles, towers.map((tw) => tw.footprint));
    rings = buildRings(towers, cfg.towers.ringColor);
    root.add(rings);
    far = new FarView(g, cfg.farView, g.config.get('camera').flying);
    hud = document.createElement('div');
    hud.id = 'heli-hud';
    hud.hidden = true;
    hud.innerHTML = '<span class="drive-name"></span><span class="drive-speed"></span><span class="heli-alt"></span><span class="heli-hpbar"><i class="heli-hp"></i></span>';
    g.ui.appendChild(hud);
    if (!g.save.data.owned.helicopters) g.save.data.owned.helicopters = [];
    offs = [
      g.events.on('input:action', onAction),
      g.events.on('heli:grant', ({ type }) => {
        if (!cfg.types[type]) return log.warn(`heli:grant — unknown helicopter "${type}"`);
        g.save.data.owned.helicopters.push({ type });
        g.save.flush();
        g.events.emit('toast:show', { key: 'heli.bought', vars: { heli: pickName(cfg.types[type].name) } });
      }),
      g.events.on('vehicle:forceExit', forceOut),
      g.events.on('player:busted', forceOut),
      g.events.on('player:died', forceOut),
      g.events.on('game:ready', blips),
    ];
    blips();
    g.helicopters = {
      get list() { return helis; }, get towers() { return towers; }, get driving() { return driving; },
      get farView() { return far; },
      top: (x, z) => top(x, z),
      spawn: (type, at) => spawn(type, at, { moved: true }),
      enter: (h) => enter(h),
      exitSpot: () => (driving ? exitSpot(driving) : null),
      damage: (h, hp) => damage(h, hp),
    };
    log.info(`helicopters: ${towers.length} helipad towers (${towers.map((tw) => tw.id).join(', ')})`);
  },

  update(dt) {
    if (!game.player) return;
    tidy();
    if (driving && (game.player.mode !== 'vehicle' || game.player.vehicle !== driving)) driving = null; // thrown out
    if (driving && !game.paused) flyInput(driving);
    const P = cfg.physics;
    for (const h of [...helis]) {
      if (h.removed) continue;
      if (h === driving || h.rpm > 0 || !h.grounded || h.state !== 'ok') {
        const hit = h.update(dt, top);
        const wall = hit.wall > P.crashSpeed ? hit.wall - P.crashSpeed : 0;
        const land = hit.land > P.landCrashSpeed ? hit.land - P.landCrashSpeed : 0;
        if (wall + land > 0) {
          damage(h, (wall + land) * P.damagePerSpeed);
          if (h === driving) {
            game.cameraRig.shake?.(Math.min(1, (wall + land) / 12));
            game.events.emit('heli:crash', { id: h.id, speed: wall + land });
            game.events.emit('toast:show', { key: 'heli.crash' });
          }
        }
        if (h.state === 'burning') {
          h.burn -= dt;
          if (h.burn <= 0 || (h.grounded && h.burn < P.burnSeconds - 1.5)) { explode(h); continue; }
        }
      } else {
        h.time += dt;
        h.sync(dt);
      }
      h.target.x = h.x; h.target.y = h.y + 1.4; h.target.z = h.z;
      groundCircle(h);
      effects(h, dt);
    }
    if (driving) seatPlayer();
    far.update(dt, driving);
    // Prompts: get out / get in / lift.
    if (driving) setPrompt(driving.grounded && exitSpot(driving) ? 'heli.exit' : null);
    else if (game.player.mode === 'onFoot' && !game.ride) {
      const lift = liftAt(towers, game.player.position, cfg.towers.liftRange);
      const h = lift ? null : nearbyHeli();
      if (lift) setPrompt(lift.up ? 'heli.liftUp' : 'heli.liftDown');
      else if (h) setPrompt(h.tags.resident && !h.tags.own && !h.tags.stolen ? 'heli.steal' : 'heli.enter', { heli: pickName(h.T.name) });
      else if (game.player.deck?.roof) setPrompt('heli.roofDown');   // 2026-12-04: stairs down
      else setPrompt(null);
    } else setPrompt(null);
    updateHud(dt);
    debugLine('heli', driving
      ? `heli ${driving.type} ${driving.speed.toFixed(1)} m/s alt ${(driving.y - game.world.heightAt(driving.x, driving.z)).toFixed(0)} m hp ${driving.health.toFixed(0)}`
      : `helis ${helis.length}${game.player.deck ? ' (on a roof)' : ''}`);
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    if (driving) forceOut();
    setPrompt(null);
    for (const h of [...helis]) remove(h);
    far?.reset();
    rings?.userData.dispose();
    root?.removeFromParent();
    hud?.remove();
    towers = [];
  },
};
