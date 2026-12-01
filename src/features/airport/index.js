// Feature: airport (Roadmap 2 S10) — Breaking City International Airport, Sonali Town airstrip
// and the passenger flights between them.
//
//   ./site.js      a code-built place on a terrain pad (Kit + colliders + sky boxes for aircraft)
//   ./airport.js   the airport (runway, taxiway, apron, terminal, tower, hangars, fence + gate)
//   ./town.js      Sonali Town (airstrip, shed, houses, water tank)
//   ./runway.js    runway markings + lights, taxiway, windsock, lamps   ./boards.js  name boards
//   ./flight.js    the airliner (a transit unit), its route and the flight
//
// Both places are built only when Shoumik comes near (data/streaming.json → areas 'airport' /
// 'town'; without the streamer: when within buildDistance), so the first play stays small. Then
// the parked airliners appear and airport:built { id } tells the planes feature to park its planes.
// Passenger flight: the glowing ring in front of the terminal (or the Sonali Town shed) → E →
// pay the fare (economy.json → fares.plane) → fade → in a seat of the airliner with other
// passengers (the shared Rider + Passengers, like the bus / MRT / launch) → it taxis, takes off,
// flies a loop over the city, lands at the other field and taxis to the gate → E / নামো = get
// off in front of the terminal. ⏩ = skip to the gate. Helicopters can land anywhere on the apron
// (a painted helipad is there too); the buildings are sky boxes, so aircraft crash into them.
//
// Events  listens stream:loaded { group }, input:action, player:busted, player:died, game:ready
//         sends   airport:built { id }, map:blips { id: 'airports' }, prompt:show / prompt:hide,
//                 toast:show, ride:* (via the Rider), ride:paid (fares.js)
// Debug: BC.airport (see the bottom of this file).

import * as THREE from 'three';
import { log, debugLine } from '../../core/debug.js';
import { Rng } from '../../core/rng.js';
import { pickName, formatMoney, formatNumber } from '../../ui/i18n.js';
import { markGlow } from '../../world/graphics/glow.js';
import { COLLIDE } from '../../world/collision.js';
import { padFrame } from '../../entities/aircraft/frame.js';
import { FarView } from '../../entities/aircraft/farView.js';
import { acquireRider } from '../../entities/transit/rider.js';
import { Passengers } from '../../entities/transit/passengers.js';
import { pickSeat } from '../../entities/transit/cabin.js';
import { fareFor, payFare } from '../../entities/transit/fares.js';
import { acquireCrowd } from '../../entities/people/crowd.js';
import { Site } from './site.js';
import { buildAirport } from './airport.js';
import { buildTown } from './town.js';
import { Airliner, Flight, makeRoute } from './flight.js';

const BUILD_DISTANCE = 700; // only used when the streaming feature is off

let game = null;
let cfg = null;
let F = null;
let fields = [];
let ride = null;        // { flight, unit, from, to }
let passengers = null;
let far = null;
let offs = [];
let promptKey = null;
let noteKey = null;
let noteTimer = 0;
let blipsSent = false;

const NOTES = { board: 'airport.boarding', taxi: 'airport.taxi', roll: 'airport.takeoff', climb: 'airport.takeoff', cruise: 'airport.cruise', approach: 'airport.landing', landing: 'airport.landing', taxiIn: 'airport.landing', arrived: 'airport.arrived' };

function setPrompt(key, vars) {
  const id = key ? key + JSON.stringify(vars || '') : null;
  if (id === promptKey) return;
  promptKey = id;
  if (key) game.events.emit('prompt:show', { id: 'airport', key, vars });
  else game.events.emit('prompt:hide', { id: 'airport' });
  if (key) game.transitPrompt = 'airport';            // E is ours (the vehicles feature ignores it)
  else if (game.transitPrompt === 'airport') game.transitPrompt = null;
}

const other = (f) => fields.find((x) => x !== f);
const local = (f, x, z) => f.frame.toWorld(x, z);

/** Glowing ticket ring (like a shop ring) at a field's ticket point. */
function makeRing(f) {
  const color = new THREE.Color(cfg.mapColor);
  const group = new THREE.Group();
  group.name = `ticket-${f.id}`;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(F.ticketRange * 0.8, 0.08, 4, 24), markGlow(new THREE.MeshBasicMaterial({ color }), 'marker'));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(F.ticketRange * 0.8, F.ticketRange * 0.8, 3, 16, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  beam.position.y = 1.5;
  for (const m of [ring, beam]) m.userData.noCastShadow = true;
  group.add(ring, beam);
  const w = local(f, f.def.ticket[0], f.def.ticket[1]);
  group.position.set(w.x, game.world.heightAt(w.x, w.z) + 0.04, w.z);
  game.scene.add(group);
  return { group, ring, x: w.x, z: w.z };
}

/** A parked airliner at stand `id` of field f. */
function parkAirliner(f, standId) {
  const s = f.def.stands.find((x) => x.id === standId);
  if (!s) return null;
  const a = new Airliner(game, cfg.airliner);
  const w = local(f, s.x, s.z);
  a.place(w.x, f.frame.y, w.z, f.frame.heading(s.heading));
  a.colliderId = game.world.collision.add(w.x - 9, w.z - 9, w.x + 9, w.z + 9, COLLIDE.SOLID); // fuselage + engines: people walk round it
  return a;
}

function removeAirliner(a) {
  if (!a) return;
  if (a.colliderId != null) game.world.collision.setFlags(a.colliderId, 0);
  a.dispose();
}

async function build(f) {
  if (f.site || f.building) return;
  f.building = true;
  const site = new Site(game, f.frame, `airport-${f.id}`);
  try {
    if (f.id === 'airport') await buildAirport(site, f.def, f.def.name);
    else await buildTown(site, f.def, f.def.name);
    await site.finish();
  } catch (err) {
    log.warn(`airport: building ${f.id} failed`, err);
    f.building = false;
    return;
  }
  f.site = site;
  f.building = false;
  f.ring = makeRing(f);
  if (!(ride && ride.to === f && ride.flight.phase !== 'board')) f.airliner = parkAirliner(f, f.def.flight.stand);
  f.parked = f.def.stands.filter((s) => s.parked).map((s) => parkAirliner(f, s.id));
  game.events.emit('airport:built', { id: f.id });
  log.info(`airport: ${f.id} built (${site.k.colliders.length} colliders, ${site.boxes.length} sky boxes)`);
}

function blips() {
  const pts = [];
  for (const f of fields) {
    const pad = f.frame.pad;
    const at = f.id === 'airport'
      ? local(f, -(pad.x1 - pad.x0) / 2 - 20, f.def.fence.gate.z)
      : local(f, f.def.street.toX, (pad.z1 - pad.z0) / 2 + 20);
    pts.push({ id: f.id, x: at.x, z: at.z, label: f.def.name, icon: cfg.mapIcon, group: 'airports', color: cfg.mapColor, routeable: true, big: true });
  }
  game.events.emit('map:blips', { id: 'airports', points: pts });
  blipsSent = true;
}

/** The ticket ring he is standing in (built field, on foot, no ride), or null. */
function ticketHere() {
  const p = game.player.position;
  if (game.player.mode !== 'onFoot' || game.ride) return null;
  return fields.find((f) => f.ring && Math.hypot(f.ring.x - p.x, f.ring.z - p.z) < F.ticketRange) || null;
}

function startFlight(from) {
  const to = other(from);
  let unit = from.airliner;
  if (!unit) unit = parkAirliner(from, from.def.flight.stand);
  from.airliner = null;
  if (unit.colliderId != null) { game.world.collision.setFlags(unit.colliderId, 0); unit.colliderId = null; }
  const field = game.world.terrain.field;
  const route = makeRoute(from, to, F, (c, r) => ({ x: field.X(c), z: field.Z(r) }));
  const flight = new Flight(unit, route, F);
  ride = { flight, unit, from, to };
  passengers.setUnits([unit]);
  const seat = pickSeat(unit.cabin);
  passengers.reserve(unit, seat);
  const rider = acquireRider(game);
  rider.board(unit, seat, {
    kind: 'plane', line: F.line, icon: F.icon, vehicle: null,
    onOff: () => getOff(),
    onSkip: () => { if (ride && !ride.flight.arrived) rider.fadeThen(() => ride?.flight.skip()); },
  });
  noteKey = null;
  log.info(`airport: flight ${from.id} → ${to.id}, ${Math.round(flight.total)} m`);
}

/** Off the plane at the gate (only once it has stopped there). */
function getOff() {
  if (!ride) return;
  if (!ride.flight.arrived) { game.events.emit('toast:show', { key: 'airport.notYet' }); return; }
  const rider = acquireRider(game);
  if (rider.fading) return;
  rider.fadeThen(() => finish(ride.to));
}

/** End the ride: he steps out at field f's exit; the airliner stays at the gate there. */
function finish(f) {
  if (!ride) return;
  const { unit, from, to } = ride;
  const rider = acquireRider(game);
  const [x, z, hd] = f.def.exit;
  const w = local(f, x, z);
  passengers.setUnits([]);
  rider.leave({ x: w.x, z: w.z, heading: f.frame.heading(hd) });
  far.reset();
  if (f === to && ride.flight.arrived) {
    removeAirliner(to.airliner);
    to.airliner = unit;
    const c = unit;
    c.colliderId = game.world.collision.add(c.x - 9, c.z - 9, c.x + 9, c.z + 9, COLLIDE.SOLID);
  } else removeAirliner(unit);
  if (from.site && !from.airliner) from.airliner = parkAirliner(from, from.def.flight.stand);
  if (to.site && !to.airliner) to.airliner = parkAirliner(to, to.def.flight.stand);
  ride = null;
}

/** Busted / wasted on board: the ride ends where it started (the jail / hospital move him anyway). */
function abort() {
  if (ride) finish(ride.from);
}

function onAction() {
  const g = game;
  if (g.paused || g.player.dead) return;
  if (ride && g.ride) { getOff(); return; }
  const f = ticketHere();
  if (!f) return;
  const rider = acquireRider(g);
  if (rider.fading) return;
  if (!payFare(g, F.fareId)) return;
  g.events.emit('toast:show', { key: 'airport.paid', vars: { fare: formatMoney(fareFor(g, F.fareId)) } });
  setPrompt(null);
  rider.fadeThen(() => startFlight(f));
}

function updateRide(dt) {
  const { flight, unit, to } = ride;
  flight.update(dt);
  // The arriving airliner takes the gate: the one parked there goes (it is far out of sight).
  if ((flight.phase === 'landing' || flight.arrived) && to.airliner) { removeAirliner(to.airliner); to.airliner = null; }
  const rider = acquireRider(game);
  rider.update(dt);
  far.update(dt, flight.phase === 'board' ? null : unit);
  noteTimer -= dt;
  const key = NOTES[flight.phase] || null;
  if (key !== noteKey || (flight.phase === 'cruise' && noteTimer <= 0)) {
    noteKey = key;
    noteTimer = 1;
    const min = formatNumber(Math.max(1, Math.ceil(flight.secondsLeft() / 60)));
    rider.setNext(to.def.name, null, key, { min });
  }
}

export default {
  id: 'airport',

  async init(g) {
    game = g;
    cfg = g.config.get('airport');
    F = cfg?.flights;
    fields = [];
    for (const key of ['airport', 'town']) {
      const def = cfg?.[key];
      const frame = def && padFrame(g.world, def.padId, def.angle);
      if (frame) fields.push({ id: key, def, frame, site: null, building: false, ring: null, airliner: null, parked: [] });
    }
    if (fields.length < 2) { log.warn('airport: the airport / town pads are missing in data/terrain.json (terrain off?) — the airport is off'); return; }
    const crowd = await acquireCrowd(g);
    passengers = new Passengers(g, crowd, new Rng(g.config.get('world').seed ^ 0xa1e7));
    far = new FarView(g, g.config.get('planes')?.farView || { minAltitude: 25, fullAltitude: 130, boost: {} }, g.config.get('camera').plane);
    offs = [
      g.events.on('stream:loaded', ({ group }) => { const f = fields.find((x) => x.id === group); if (f) build(f); }),
      g.events.on('input:action', onAction),
      g.events.on('player:busted', abort),
      g.events.on('player:died', abort),
      g.events.on('game:ready', blips),
    ];
    blips();
    g.airport = {
      get fields() { return fields; }, get ride() { return ride; }, get passengers() { return passengers; },
      build: (id) => build(fields.find((f) => f.id === id)),
      fly: (id) => { const f = fields.find((x) => x.id === id); if (f && !ride) startFlight(f); },
      skip: () => ride?.flight.skip(),
      getOff: () => getOff(),
      ticket: (id) => { const f = fields.find((x) => x.id === id); return f?.ring ? { x: f.ring.x, z: f.ring.z } : null; },
      report: () => fields.map((f) => ({ id: f.id, built: !!f.site, colliders: f.site?.colliderIds.length || 0, sky: f.site?.boxes.length || 0, airliner: !!f.airliner })),
    };
    log.info(`airport: ${fields.map((f) => f.id).join(' + ')} (built when near)`);
  },

  update(dt) {
    if (!passengers || !game.player) return;
    const p = game.player.position;
    if (!game.streamer) for (const f of fields) if (!f.site && Math.hypot(f.frame.cx - p.x, f.frame.cz - p.z) < BUILD_DISTANCE) build(f);
    if (!blipsSent) blips();
    for (const f of fields) {
      if (!f.ring) continue;
      const d = Math.hypot(f.ring.x - p.x, f.ring.z - p.z);
      f.ring.group.visible = d < 160;
      if (f.ring.group.visible) f.ring.ring.rotation.z += dt * 1.5;
      f.airliner?.sync(dt);
    }
    if (ride) {
      if (game.ride && game.ride.unit === ride.unit) updateRide(dt);
      else { ride = null; far.reset(); passengers.setUnits([]); } // the ride was ended elsewhere
    }
    passengers.update(dt);
    const f = ticketHere();
    if (f) {
      const to = other(f);
      setPrompt('airport.ticket', { dest: pickName(to.def.name), fare: formatMoney(fareFor(game, F.fareId)) });
    } else setPrompt(null);
    if (ride) debugLine('airport', `flight ${ride.from.id}→${ride.to.id} ${ride.flight.phase} ${Math.round(ride.flight.s)}/${Math.round(ride.flight.total)} m v ${ride.unit.v.toFixed(0)} alt ${(ride.unit.y - game.world.heightAt(ride.unit.x, ride.unit.z)).toFixed(0)}`);
    else debugLine('airport', `airport ${fields.map((x) => `${x.id}:${x.site ? 'built' : '-'}`).join(' ')}`);
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    if (ride) abort();
    setPrompt(null);
    passengers?.dispose();
    for (const f of fields) {
      f.site?.dispose();
      removeAirliner(f.airliner);
      f.parked?.forEach(removeAirliner);
      f.ring?.group.removeFromParent();
    }
    fields = [];
    far?.reset();
  },
};
