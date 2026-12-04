// Feature: interiors (Roadmap 2 S11) — walk into buildings.
//
// A glowing door stands on the wall of: the homes Shoumik owns (bed = sleep: full health + save +
// spawn point; wardrobe = change clothes; garage door = out to his parked vehicles), a few shops and
// restaurants (the shop panel opens at the counter inside instead of the ring outside), Breaking
// School + Breaking Biology (classrooms: sit at a desk = Class Mode, quiz rules unchanged), Police
// HQ (lobby + front desk where bail is paid after BUSTED, officers inside) and three apartment
// buildings (stairwell + one flat). Walk into the door (or press ঢোকো / E) → fade → the room; walk
// back out of the door (or E there) → fade → on the street in front of the door.
//
// Rooms (./room.js) are built only when Shoumik comes near a door and thrown away when he is far
// (data/interiors.json → door.buildDistance / dropDistance); the furniture file (Kenney Furniture
// Kit, assets/interiors/furniture.glb, Medium/High) downloads after the start or when near a door;
// Low and a missing file use code-built boxes. Rooms sit UNDER the block behind the door (depth,
// inset), drawn only while he is inside; he stands on a deck (player feature) with the furniture as
// its solids, the camera stays inside the room (cameraRig.room).
// Police rule (owner's choice for S11): police WAIT AT THE DOOR. Inside, nobody can see, shoot,
// punch or bust him and his stars do not fade (wanted:hold); officers gather at the door, so walking
// out with stars means meeting them. Walking into Police HQ with stars = busted at once.
// 2026-12-04 (owner): hurting or killing an officer INSIDE Police HQ sets off the alarm (./hqFight.js):
// stars at once (crime policeHqAttack), the officers there shoot back and more run in.
// Inside he is otherwise safe (game.player.indoor: no damage). 2026-12-04 (owner): he can punch and shoot inside
// and everybody in a room can be killed (./people.js, src/entities/people/shootable.js).
//
// Events  listens shops:placed { spots } (shops: rings that became doors + homes), home:owned,
//                 input:action, class:closed, wanted:changed, bail:due { stars, bail, handled }
//                 (jail: the bail is paid at the Police HQ desk), bail:paid, language:changed
//         sends   interior:doors { shops, homes, entrances } (shops / entrances hide those rings),
//                 interior:changed { inside, id } (dayNight indoor light, weather: no rain),
//                 player:teleport { deck } / freeze / action, shop:open { id }, home:sleep { id },
//                 entrance:enter { id, place } (Class Mode), bail:atDesk, player:busted { stars },
//                 wanted:hold { on }, prompt:show / prompt:hide { id: 'interior' }, toast:show,
//                 map:blips { id: 'interiors' }
// Debug: BC.interiors (doors, inside, enter(id), leave(), use(kind), report()).

import * as THREE from 'three';
import { log, debugLine } from '../../core/debug.js';
import { pickName } from '../../ui/i18n.js';
import { dirByName } from '../../world/roads.js';
import { acquireCrowd } from '../../entities/people/crowd.js';
import { acquireCombatFx } from '../../entities/effects/combatFx.js';
import { buildRoom, brandRoom } from './room.js';
import { findWall, cornerSpot, makeDoorMarker } from './doors.js';
import { RoomPeople } from './people.js';
import { Wardrobe } from './wardrobe.js';

let game = null;
let cfg = null;
let crowd = null;
let doors = [];
let inside = null;         // { door, index, room, people, armed }
let busy = false;          // fading
let sitting = null;        // the desk spot he sits at
let stars = 0;
let bailDue = false;       // busted: he is taken to the Police HQ desk
let kit = null;            // furniture GLB scene
let kitWanted = false;
let mats = null;
let fadeEl = null;
let wardrobe = null;
let time = 0;
let promptKey = null;
let offs = [];
let seed = 1;

const LAYER = 5;           // camera layer used while inside: only the room, Shoumik, people and lights
const KEEP = ['shoumik', 'crowd', 'real-people', 'bullet-tracers', 'blood-pools'];
let layerTimer = 0;
let cameraMask = null;
const furnitureOn = () => cfg.furnitureOn.includes(game.qualityName);

/** Room lights itself a little (same look day and night), like the hotels. */
function selfLit(mat, amount) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSelfLight = { value: amount };
    sh.fragmentShader = `uniform float uSelfLight;\n${sh.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uSelfLight;');
  };
  mat.customProgramCacheKey = () => `selfLit${amount}`;
  return mat;
}

function prompt(key, vars) {
  if (key || inside) game.transitPrompt = 'interior';                // E is ours (vehicles ignore it)
  else if (game.transitPrompt === 'interior') game.transitPrompt = null;
  const id = key ? key + JSON.stringify(vars || '') : null;
  if (id === promptKey) return;
  promptKey = id;
  if (key) game.events.emit('prompt:show', { id: 'interior', key, vars });
  else game.events.emit('prompt:hide', { id: 'interior' });
}

function fade(seconds, mid) {
  busy = true;
  fadeEl.style.transitionDuration = `${seconds / 2}s`;
  fadeEl.hidden = false;
  requestAnimationFrame(() => fadeEl.classList.add('on'));
  setTimeout(() => {
    try { mid(); } catch (err) { log.error('interiors: fade step failed', err); }
    fadeEl.classList.remove('on');
  }, (seconds * 1000) / 2);
  setTimeout(() => { fadeEl.hidden = true; busy = false; }, seconds * 1000 + 60);
}

// ---- doors
function addDoor(def, spot, extra = {}) {
  if (doors.some((d) => d.id === (extra.id || def.id))) return null;
  const D = cfg.door;
  const wall = findWall(game.world, spot.x, spot.z, D.maxWallDistance);
  // No wall that close: the door stands free at the spot, facing back towards the junction.
  const w = wall || { x: spot.x, z: spot.z, nx: spot.sx ? (Math.abs(spot.sx) > Math.abs(spot.sz) ? -Math.sign(spot.sx) : 0) : 0, nz: spot.sz ? -Math.sign(spot.sz) : 1 };
  if (!w.nx && !w.nz) w.nz = 1;
  const kind = extra.kind || def.kind;
  const door = {
    id: extra.id || def.id, def, kind, rooms: def.rooms, built: null,
    name: extra.name || def.name || { en: def.id, bn: def.id },
    icon: extra.icon || def.icon || '🚪', color: D.colors[kind] || '#ffffff',
    shop: def.shop || null, entrance: def.entrance || null, homeId: extra.homeId || null, brand: def.brand || null,
    x: w.x, z: w.z, nx: w.nx, nz: w.nz, y: game.world.heightAt(w.x, w.z), angle: Math.atan2(w.nx, w.nz),
  };
  door.outside = { x: w.x + w.nx * 1.5, z: w.z + w.nz * 1.5, heading: door.angle };
  door.marker = makeDoorMarker(game, door, D);
  doors.push(door);
  return door;
}

function placeFixedDoors() {
  const places = game.content.get('places') || [];
  const markers = game.world.landmarks?.markers || [];
  for (const def of cfg.doors) {
    if (def.entrance) {
      const m = markers.find((x) => x.id === def.entrance);
      const place = places.find((p) => p.id === def.entrance);
      if (m) addDoor(def, m, { name: place?.name });
    } else if (def.place) {
      const place = places.find((p) => p.id === def.place);
      if (place) addDoor(def, cornerSpot(game.world, place.col, place.row, def.corner));
    } else if (def.col != null) addDoor(def, cornerSpot(game.world, def.col, def.row, def.corner));
  }
}

function onShopsPlaced({ spots }) {
  for (const s of spots) {
    if (s.homeId) addDoor(cfg.homes, s, { id: `home-${s.homeId}`, homeId: s.homeId, name: s.name, kind: cfg.homes.kind, icon: cfg.homes.icon });
    else {
      const def = cfg.doors.find((d) => d.shop === s.id);
      if (def) addDoor(def, s, { name: s.name, icon: s.icon });
    }
  }
  sendBlips();
}

function sendBlips() {
  game.events.emit('map:blips', {
    id: 'interiors',
    points: doors.filter((d) => d.kind === 'apartment' || d.kind === 'police').map((d) => ({ id: d.id, x: d.outside.x, z: d.outside.z, color: d.color, icon: d.icon, label: d.name, group: d.kind === 'police' ? 'policehq' : 'apartments', routeable: true })),
  });
}

// ---- rooms
function frameOf(door, index) {
  const I = cfg.inset;
  return { cx: door.x - door.nx * I, cz: door.z - door.nz * I, y: door.y - cfg.depth - index * cfg.roomGap, angle: door.angle };
}

function build(door) {
  if (door.built) return door.built;
  const ctx = { cfg, materials: mats, kit: furnitureOn() ? kit : null, door };
  door.built = door.rooms.map((id, i) => {
    const def = brandRoom(cfg.rooms[id], door.brand);
    const room = buildRoom(def, frameOf(door, i), ctx);
    game.scene.add(room.group);
    return room;
  });
  door.builtWithKit = !!ctx.kit;
  log.info(`interiors: built ${door.id} (${door.rooms.join(' + ')}${ctx.kit ? ', furniture models' : ', code-built furniture'})`);
  return door.built;
}

function drop(door) {
  if (!door.built || inside?.door === door) return;
  door.built.forEach((r) => r.dispose());
  door.built = null;
}

function wantKit() {
  if (kitWanted || !furnitureOn() || !game.assets.url(cfg.furnitureAsset)) return;
  kitWanted = true;
  game.assets.load(cfg.furnitureAsset).then((scene) => {
    kit = scene;
    kit.updateMatrixWorld(true);
    // Rooms built with stand-ins before the file arrived are rebuilt with the models (not the one he is in).
    for (const d of doors) if (d.built && !d.builtWithKit && inside?.door !== d) drop(d);
  }, (err) => log.warn('interiors: furniture models not available, using code-built ones', err?.message || err));
}

// ---- what the camera sees inside: the city above is not drawn at all (camera layers, no
// visibility changes on other features' objects). Shadows follow the camera layers too.
function keepLayer() {
  const s = game.scene;
  for (const c of s.children) {
    if (c.isLight || KEEP.includes(c.name) || c === inside?.room.group || c === game.player.model) c.traverse((o) => o.layers.enable(LAYER));
  }
}

function setLayer(on) {
  const cam = game.camera;
  if (on && cameraMask == null) { cameraMask = cam.layers.mask; keepLayer(); cam.layers.set(LAYER); }
  else if (!on && cameraMask != null) { cam.layers.mask = cameraMask; cameraMask = null; }
}

// ---- going in / out
function show(door, index, at = null) {
  const room = build(door)[index];
  const prev = inside;
  if (prev && (prev.door !== door || prev.index !== index)) { prev.room.group.visible = false; prev.people?.dispose(); }
  const spot = at || room.entry;
  game.player.indoor = { id: door.id, door: { x: door.outside.x, z: door.outside.z } };
  game.events.emit('player:teleport', { x: spot.x, z: spot.z, heading: spot.heading, deck: { ...room.deck, exit: door.outside } });
  room.group.visible = true;
  const share = cfg.peopleShare[game.qualityName] ?? 1;
  const people = prev?.room === room ? prev.people : new RoomPeople(game, crowd, room, share, seed ^ (doors.indexOf(door) * 977 + index * 31), door.kind === 'police');
  inside = { door, index, room, people, armed: false, deck: game.player.deck };
  game.cameraRig.room = { ...room.camRoom, pad: cfg.camera.roomPadding };
  setLayer(true);
  keepLayer();
  game.cameraRig.setTarget(game.player, 'interior', true);
  if (!prev) {
    game.world.sky.indoorLight = cfg.indoorLight.ambient;
    game.events.emit('interior:changed', { inside: true, id: door.id });
    if (stars > 0) game.events.emit('wanted:hold', { on: true });
  }
  prompt(null);
}

function enter(door, index = 0, at = null, then = null) {
  if (busy) return;
  const P = game.player;
  if (!P || P.mode !== 'onFoot' || P.dead) return;
  fade(cfg.fadeSeconds, () => {
    show(door, index, at);
    if (!at) game.events.emit('toast:show', { key: 'interior.welcome', vars: { place: pickName(door.name) } });
    if (door.kind === 'police' && stars > 0 && cfg.police.bustInHq) game.events.emit('player:busted', { stars });
    else if (stars > 0) game.events.emit('toast:show', { key: 'interior.policeWait' });
    then?.();
  });
}

/** Back on the street (or `to` = { x, z, heading } for the garage door). */
function leave(to = null) {
  if (!inside || busy) return;
  if (bailDue) { game.events.emit('toast:show', { key: 'interior.payFirst' }); return; }
  const { door } = inside;
  fade(cfg.fadeSeconds, () => {
    const at = to || door.outside;
    cleanup();
    game.events.emit('player:teleport', { x: at.x, z: at.z, heading: at.heading });
  });
}

/** He is outside again (left, or teleported away by jail / wasted). */
function cleanup() {
  if (!inside) return;
  standUp(false);
  inside.room.group.visible = false;
  inside.people?.dispose();
  inside = null;
  game.player.indoor = null;
  game.cameraRig.room = null;
  setLayer(false);
  game.cameraRig.setTarget(game.player, 'onFoot', true);
  game.world.sky.indoorLight = 0;
  game.events.emit('interior:changed', { inside: false, id: null });
  game.events.emit('wanted:hold', { on: false });
  prompt(null);
}

// ---- using things inside
function garageExit() {
  const vc = game.config.get('vehicles');
  const g = { ...vc.garage, ...(game.save.data.garage || {}) };
  const d = dirByName(g.dir);
  const roads = game.world.roads;
  if (d == null || !roads.hasRoad(g.col, g.row, d)) return null;
  const seg = roads.segment(g.col, g.row, d, cfg.garageExit.sidewalkOffset);
  const u = Math.max(1, g.firstAt - cfg.garageExit.before);
  return { x: seg.ax + seg.fx * u, z: seg.az + seg.fz * u, heading: seg.heading };
}

function sitAt(spot) {
  sitting = spot;
  game.events.emit('player:teleport', { x: spot.seat.x, z: spot.seat.z, heading: spot.heading, deck: inside.deck });
  game.events.emit('player:freeze', { on: true });
  game.events.emit('player:action', { name: 'sit' });
  game.cameraRig.setTarget(game.player, 'interior', true);
  const place = (game.content.get('places') || []).find((p) => p.id === inside.door.entrance) || null;
  game.events.emit('entrance:enter', { id: inside.door.entrance, place });
  if (!game.features?.get?.('classes')) { game.events.emit('toast:show', { key: 'entrance.soon' }); standUp(true); }
}

function standUp(teleport = true) {
  if (!sitting) return;
  const s = sitting;
  sitting = null;
  game.events.emit('player:action', { name: 'sit', on: false });
  game.events.emit('player:freeze', { on: false });
  if (teleport && inside && !game.player.dead) {
    game.events.emit('player:teleport', { x: s.x, z: s.z, heading: s.heading, deck: inside.deck });
    game.cameraRig.setTarget(game.player, 'interior', true);
  }
}

function use(spot) {
  const door = inside.door;
  switch (spot.kind) {
    case 'counter': return game.events.emit('shop:open', { id: door.shop });
    case 'bed':
      return fade(cfg.sleep.fadeSeconds, () => game.events.emit('home:sleep', { id: door.homeId }));
    case 'wardrobe': return wardrobe.open();
    case 'garage': {
      const at = garageExit();
      return at ? leave(at) : game.events.emit('toast:show', { key: 'interior.noGarage' });
    }
    case 'desk': return sitAt(spot);
    case 'bail':
      if (bailDue) return game.events.emit('bail:atDesk', {});
      return game.events.emit('toast:show', { key: 'interior.noBail' });
    case 'link': {
      const target = inside.door.built[spot.to];
      return fade(cfg.fadeSeconds, () => show(door, spot.to, target.entry));
    }
    default:
  }
}

function spotHere() {
  const p = game.player.position;
  let best = null, bd = Infinity;
  for (const s of inside.room.spots) {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < s.r && d < bd) { bd = d; best = s; }
  }
  return best;
}

const SPOT_KEYS = { counter: 'interior.counter', bed: 'interior.bed', wardrobe: 'interior.wardrobe', garage: 'interior.garage', desk: 'interior.desk', bail: 'interior.bail' };

function onAction() {
  if (busy || game.paused || !game.player || game.player.mode !== 'onFoot' || game.player.dead) return;
  if (inside) {
    if (sitting) return;
    const s = spotHere();
    if (s) return use(s);
    if (nearDoorInside()) return goOut();
    return;
  }
  const d = doorHere(cfg.door.enterRadius);
  if (d) enter(d);
}

function goOut() {
  const ex = inside.room.def.exitTo;
  if (ex != null) {
    const back = inside.door.built[ex].spots.find((s) => s.kind === 'link') || inside.door.built[ex].entry;
    fade(cfg.fadeSeconds, () => show(inside.door, ex, { x: back.x, z: back.z, heading: back.heading + Math.PI }));
  } else leave();
}

function nearDoorInside() {
  const l = inside.room.toLocal(game.player.position.x, game.player.position.z);
  return l.z > -cfg.door.exitRadius - 0.6 && Math.abs(l.x) < cfg.door.width;
}

function doorHere(radius) {
  const p = game.player.position;
  let best = null, bd = radius;
  for (const d of doors) {
    const dist = Math.hypot(d.x - p.x, d.z - p.z);
    if (dist < bd) { bd = dist; best = d; }
  }
  return best;
}

// ---- Police HQ desk (jail feature: bail:due when busted)
function onBailDue(e) {
  const hq = doors.find((d) => d.kind === 'police');
  if (!hq) return;
  e.handled = true;
  bailDue = true;
  const desk = () => {
    const room = build(hq)[0];
    const s = room.spots.find((x) => x.kind === 'bail');
    return s ? { x: s.x, z: s.z, heading: s.heading } : room.entry;
  };
  busy = false;
  fade(cfg.fadeSeconds, () => {
    show(hq, 0, desk());
    game.events.emit('bail:atDesk', {});
  });
}

export default {
  id: 'interiors',

  async init(g) {
    game = g;
    cfg = g.config.get('interiors');
    seed = (g.config.get('world').seed ^ 0x51a7e) >>> 0;
    g.cameraRig.cfg.interior = cfg.camera;
    crowd = await acquireCrowd(g);
    await acquireCombatFx(g); // muzzle flashes / tracers / blood of the Police HQ fight (./hqFight.js)
    const facade = g.world.shared.facadeMaterial;
    mats = {
      lit: selfLit(new THREE.MeshLambertMaterial({ map: facade.map, vertexColors: true }), cfg.indoorLight.selfLight),
      glow: g.world.landmarks?.materials?.glow || new THREE.MeshBasicMaterial({ vertexColors: true }),
      furniture: selfLit(new THREE.MeshLambertMaterial({ vertexColors: true }), cfg.indoorLight.selfLight),
    };
    fadeEl = document.createElement('div');
    fadeEl.className = 'hotel-fade';
    fadeEl.hidden = true;
    fadeEl.style.pointerEvents = 'none';
    g.ui.appendChild(fadeEl);
    wardrobe = new Wardrobe(g);

    offs = [
      g.events.on('shops:placed', onShopsPlaced),
      g.events.on('input:action', onAction),
      g.events.on('class:closed', () => standUp(true)),
      g.events.on('wanted:changed', ({ stars: s }) => {
        // Stars that come up INSIDE (e.g. the Police HQ alarm): they must not fade while he hides in
        // here — the police wait at the door, like when he walked in wanted.
        if (inside && !stars && s > 0) game.events.emit('wanted:hold', { on: true });
        stars = s || 0;
      }),
      g.events.on('bail:due', onBailDue),
      g.events.on('bail:paid', () => { bailDue = false; }),
      g.events.on('language:changed', () => doors.forEach((d) => d.marker.redraw())),
      g.events.on('game:ready', sendBlips),
    ];
    placeFixedDoors();
    // Shops and entrances hide the rings that became doors and tell us where they were.
    g.events.emit('interior:doors', { shops: cfg.doors.filter((d) => d.shop).map((d) => d.shop), homes: true, entrances: cfg.doors.filter((d) => d.entrance).map((d) => d.entrance) });
    sendBlips();

    g.interiors = {
      get doors() { return doors; },
      get inside() { return inside; },
      get sitting() { return sitting; },
      get busy() { return busy; },
      enter: (id, index = 0) => { const d = doors.find((x) => x.id === id); if (d) enter(d, index); return !!d; },
      leave: () => leave(),
      use: (kind) => { const s = inside?.room.spots.find((x) => x.kind === kind); if (s) use(s); return !!s; },
      spot: (kind) => inside?.room.spots.find((x) => x.kind === kind) || null,
      build: (id) => { const d = doors.find((x) => x.id === id); return d ? build(d) : null; },
      report: () => doors.map((d) => `${d.id} @ ${d.x.toFixed(1)},${d.z.toFixed(1)} n ${d.nx},${d.nz}${d.built ? ' built' : ''}`),
    };
    log.info(`interiors: ${doors.length} doors placed (homes and shop doors follow the shops feature)`);
  },

  update(dt) {
    const pl = game.player;
    if (!pl) return;
    time += dt;
    const p = pl.position;
    const D = cfg.door;
    let near = false;
    for (const d of doors) {
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      d.marker.group.visible = dist < D.visibleDistance && !inside;
      if (d.marker.group.visible) d.marker.update(time);
      if (dist < D.buildDistance) { near = true; if (!d.built && !busy) build(d); }
      else if (d.built && dist > D.dropDistance) drop(d);
    }
    if (near) wantKit();

    if (inside) {
      // Teleported away by somebody else (jail, wasted, a debug jump)? Then he is outside again.
      if (pl.deck !== inside.deck) {
        if (pl.deck && pl.deck.y === inside.deck.y && pl.deck.x0 === inside.deck.x0) inside.deck = pl.deck; // our own teleport (sitting, spots)
        else { cleanup(); return; }
      }
      inside.people?.update(dt);
      layerTimer -= dt;
      if (layerTimer <= 0) { layerTimer = 0.5; keepLayer(); } // new meshes (3D people, a gun in his hand)
      if (pl.mode === 'onFoot' && game.cameraRig.mode !== cfg.camera) game.cameraRig.setTarget(pl, 'interior');
      const l = inside.room.toLocal(p.x, p.z);
      if (l.z < -1.25) inside.armed = true;
      if (!busy && !sitting && !pl.frozen && inside.armed && l.z > -D.exitRadius && Math.abs(l.x) < D.width / 2) { goOut(); return; }
      if (!busy && !sitting && pl.mode === 'onFoot') {
        const s = spotHere();
        if (s) prompt(s.key || SPOT_KEYS[s.kind], { shop: pickName(inside.door.name) });
        else if (nearDoorInside()) prompt(inside.room.def.exitTo != null ? 'interior.downstairs' : 'interior.leave');
        else prompt(null);
      } else if (sitting) prompt(null);
      debugLine('interior', `inside ${inside.door.id} room ${inside.index}${sitting ? ' (sitting)' : ''}`);
      return;
    }
    if (pl.mode !== 'onFoot' || pl.dead || pl.frozen || busy) { prompt(null); debugLine('interior', ''); return; }
    const d = doorHere(D.enterRadius);
    if (d) {
      prompt('interior.enter', { place: pickName(d.name) });
      // Walking INTO the door enters by itself.
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      const toward = (pl.velocity.x * (d.x - p.x) + pl.velocity.z * (d.z - p.z)) / (dist || 1);
      if (dist < D.walkInRadius && toward > 0.5) enter(d);
    } else prompt(null);
    debugLine('interior', '');
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    cleanup();
    for (const d of doors) { d.marker.dispose(); if (d.built) d.built.forEach((r) => r.dispose()); }
    doors = [];
    wardrobe?.dispose();
    fadeEl?.remove();
    game.events.emit('map:blips', { id: 'interiors', points: [] });
    game.interiors = null;
  },
};
