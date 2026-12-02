// Feature: travel (Roadmap 3 C2) — go to another city by plane, helicopter, train, ship or car.
//
//   ./anchors.js    where a counter stands (next to the airport ring, a platform, a ghat, a roof, a highway)
//   ./tollPlaza.js  the code-built toll plaza on a highway (car trips)
//   ./menu.js       the city menu: unlock a city with Taka, or go (pay the trip fare)
// The trip itself: src/core/trip.js (save + reload) and src/ui/travelScene/ (shown while the next
// city loads). Settings: data/travel.json; cities: data/cities.json; prices: Products tab /
// data/economy.json (cityUnlock, fares.cityPlane...cityToll).
//
// On foot: walk into a green ring at a counter → E → menu. In a car (data/travel.json → carTypes):
// stop under the toll plaza → menu. No trips with wanted stars, from jail or during a ride.
// Arriving: if the save has a trip to this city, init() puts Shoumik at this city's counter of the
// same kind (by car: in a copy of his car just past the toll plaza, driving towards the city).
//
// Events  listens input:action, wanted:changed, airport:built, game:started
//         sends   prompt:show / prompt:hide, map:blips { id: 'travel' }, toast:show,
//                 city:unlocked { id, price } (menu.js), ride:paid, player:teleport, vehicle:arrive
// Debug: BC.travel (bottom of this file).

import * as THREE from 'three';
import { log, debugLine } from '../../core/debug.js';
import { pickName } from '../../ui/i18n.js';
import { markGlow } from '../../world/graphics/glow.js';
import { startTrip, currentTrip } from '../../core/trip.js';
import { cityEntry } from '../../core/city.js';
import { resolveAnchor, withOffset } from './anchors.js';
import { buildTollPlaza } from './tollPlaza.js';
import { TravelMenu } from './menu.js';

let game = null;
let cfg = null;
let counters = [];       // { def, pose, ring, plaza, building }
let menu = null;
let offs = [];
let stars = 0;
let promptKey = null;
let near = null;         // counter Shoumik stands at (on foot)
let stopT = 0;           // seconds the car has stood still under a toll plaza
let tollUsed = null;     // toll plaza whose menu already opened (until he drives away)
let resolveTimer = 0;
let arrivedTrip = null;

function setPrompt(key, vars) {
  const id = key ? key + JSON.stringify(vars || '') : null;
  if (id === promptKey) return;
  promptKey = id;
  if (key) game.events.emit('prompt:show', { id: 'travel', key, vars });
  else game.events.emit('prompt:hide', { id: 'travel' });
  if (key === 'travel.prompt') game.transitPrompt = 'travel';       // E is ours (vehicles ignore it)
  else if (game.transitPrompt === 'travel') game.transitPrompt = null;
}

/** Glowing ring like the airport ticket ring. */
function makeRing(pose) {
  const R = cfg.ring;
  const color = new THREE.Color(R.color);
  const group = new THREE.Group();
  group.name = 'travel-ring';
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R.radius, 0.08, 4, 24), markGlow(new THREE.MeshBasicMaterial({ color }), 'marker'));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(R.radius, R.radius, 3, 16, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  beam.position.y = 1.5;
  for (const m of [ring, beam]) m.userData.noCastShadow = true;
  group.add(ring, beam);
  group.position.set(pose.x, pose.y + 0.04, pose.z);
  game.scene.add(group);
  return { group, ring };
}

function tollLabels() {
  return game.config.get('strings').strings['travel.tollSign'] || { en: 'Toll Plaza', bn: 'টোল প্লাজা' };
}

/** Find the counter's place; build its ring or toll plaza. */
async function place(c) {
  if (c.pose || c.building) return c.pose;
  const pose = resolveAnchor(game, c.def);
  if (!pose) return null;
  c.building = true;
  if (c.def.mode === 'car') {
    try {
      c.plaza = await buildTollPlaza(game, pose, cfg.tollPlaza, game.config.get('terrain').highways?.width ?? 13, tollLabels());
    } catch (err) {
      log.warn(`travel: toll plaza ${c.def.id} not built`, err);
    }
  } else {
    c.ring = makeRing(pose);
  }
  c.pose = pose;
  c.building = false;
  sendBlips();
  return pose;
}

function sendBlips() {
  const label = game.config.get('strings').strings['travel.map'] || { en: 'Other cities', bn: 'অন্য শহর' };
  const points = counters.filter((c) => c.pose).map((c) => ({
    id: `travel-${c.def.id}`, x: c.pose.x, z: c.pose.z, label, icon: cfg.modes[c.def.mode].icon,
    group: 'travel', color: cfg.ring.color, routeable: true,
  }));
  game.events.emit('map:blips', { id: 'travel', points });
}

function blockedReason() {
  if (cfg.noTravelWhenWanted && stars > 0) return 'travel.wanted';
  if (game.save.data.jail) return 'travel.jail';
  if (game.ride) return 'travel.busy';
  return null;
}

function go(cityId, mode) {
  const v = game.player.vehicle;
  const vehicle = mode === 'car' && v ? { type: v.type, color: v.paint } : null;
  setPrompt(null);
  startTrip(game.save, { from: game.cityId, to: cityId, mode, counter: near?.def.id || tollUsed?.def.id || null, vehicle }, cfg.fadeSeconds);
}

function onAction() {
  if (game.paused || !near || menu.isOpen || game.player.mode !== 'onFoot') return;
  menu.open(near.def.mode);
}

/** Arriving from another city: stand at this city's counter of the same kind. */
async function arrive(trip) {
  const c = counters.find((x) => x.def.mode === trip.mode) || counters[0];
  if (!c) { log.warn('travel: this city has no travel counter; arriving at the spawn point'); return; }
  if (c.def.anchor.type === 'airportTicket' && game.airport) {
    // The airport is normally built when Shoumik comes near; build it now (wait if it is already building).
    await game.airport.build(c.def.anchor.field);
    for (let i = 0; i < 100 && !game.airport.ticket(c.def.anchor.field); i++) await new Promise((r) => setTimeout(r, 100));
  }
  const pose = await place(c);
  if (!pose) { log.warn(`travel: arrival counter ${c.def.id} not found`); return; }
  if (trip.mode === 'car' && trip.vehicle) {
    const at = withOffset(pose, [3, cfg.tollPlaza.arrivalAhead]);
    game.events.emit('player:teleport', { x: at.x, z: at.z, heading: pose.heading });
    game.events.emit('vehicle:arrive', { ...trip.vehicle, x: at.x, z: at.z, heading: pose.heading });
    tollUsed = c;                 // do not open the menu again right away
  } else {
    const at = withOffset(pose, [0, -2.5]); // just in front of the ring
    game.events.emit('player:teleport', { x: at.x, z: at.z, heading: pose.heading, deck: pose.deck });
  }
  log.info(`travel: arrived by ${trip.mode} at ${c.def.id}`);
}

function updateCar(dt, p) {
  const v = game.player.vehicle;
  const T = cfg.tollPlaza;
  let at = null;
  for (const c of counters) {
    if (c.def.mode !== 'car' || !c.pose) continue;
    if (Math.hypot(c.pose.x - p.x, c.pose.z - p.z) < T.stopRadius) at = c;
  }
  if (tollUsed && at !== tollUsed) tollUsed = null;
  if (!at || at === tollUsed) { stopT = 0; setPrompt(null); return; }
  if (!cfg.carTypes.includes(v.type)) { setPrompt('travel.tollNoCar'); return; }
  if ((v.speed || 0) > T.stopSpeed) { stopT = 0; setPrompt('travel.tollStop'); return; }
  stopT += dt;
  if (stopT < T.stopSeconds) return;
  setPrompt(null);
  tollUsed = at;
  menu.open('car');
}

export default {
  id: 'travel',

  async init(g) {
    game = g;
    cfg = g.config.get('travel');
    counters = (cfg.counters || []).map((def) => ({ def, pose: null, ring: null, plaza: null, building: false }));
    menu = new TravelMenu(g, cfg, { onGo: go, canTravel: blockedReason });
    offs = [
      g.events.on('input:action', onAction),
      g.events.on('wanted:changed', ({ stars: s }) => { stars = s || 0; }),
      g.events.on('airport:built', () => { for (const c of counters) if (!c.pose) place(c); }),
      g.events.on('game:started', () => {
        if (!arrivedTrip) return;
        const city = cityEntry(g.config.get('cities'), g.cityId);
        g.events.emit('toast:show', { key: 'travel.welcome', vars: { city: pickName(city?.name) }, seconds: 5 });
      }),
    ];
    for (const c of counters) await place(c);
    const trip = currentTrip(g.save, g.cityId);
    if (trip) {
      arrivedTrip = trip;
      await arrive(trip);
    }
    g.travel = {
      get counters() { return counters; }, get menu() { return menu; }, get trip() { return arrivedTrip; },
      open: (mode = 'plane') => menu.open(mode),
      go: (cityId, mode = 'plane') => go(cityId, mode),
      place: () => Promise.all(counters.map(place)),
    };
    log.info(`travel: ${counters.length} counters (${counters.filter((c) => c.pose).length} placed now, the rest when built)`);
  },

  update(dt) {
    const p = game.player?.position;
    if (!p) return;
    resolveTimer -= dt;
    if (resolveTimer <= 0) {
      resolveTimer = 1;
      for (const c of counters) if (!c.pose) place(c);
    }
    for (const c of counters) {
      if (!c.ring) continue;
      const d = Math.hypot(c.pose.x - p.x, c.pose.z - p.z);
      c.ring.group.visible = d < cfg.ring.showDistance;
      if (c.ring.group.visible) c.ring.ring.rotation.z += dt * 1.5;
    }
    if (menu.isOpen) return;
    if (game.player.mode === 'vehicle' && game.player.vehicle) {
      near = null;
      updateCar(dt, p);
      return;
    }
    near = null;
    if (game.player.mode === 'onFoot' && !game.ride) {
      for (const c of counters) {
        if (!c.ring) continue;
        if (Math.hypot(c.pose.x - p.x, c.pose.z - p.z) < cfg.ring.range && Math.abs((p.y ?? c.pose.y) - c.pose.y) < 2.5) near = c;
      }
    }
    if (near) setPrompt('travel.prompt', { icon: cfg.modes[near.def.mode].icon });
    else setPrompt(null);
    debugLine('travel', `travel ${counters.filter((c) => c.pose).length}/${counters.length}${near ? ' at ' + near.def.id : ''}`);
  },

  dispose() {
    for (const off of offs) off();
    offs = [];
    for (const c of counters) {
      c.plaza?.dispose();
      if (c.ring) game.scene.remove(c.ring.group);
    }
    counters = [];
    setPrompt(null);
  },
};
