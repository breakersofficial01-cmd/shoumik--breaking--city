// Mission actors (Roadmap 4 M2): the cars and people a mission step needs — rival racers, a
// runaway motorbike, a van to tail, gang cars to wreck, a passenger waiting at the kerb.
// Steps never touch three.js or the fleet themselves; they call this small service through
// ctx.actors (runner.js), so tools/missions-check.js can run them with a fake.
//
//   spawnVehicle(type, { x, z }, { heading?, rider?, color?, lane? }) → handle | null   (on the nearest road lane;
//                lane 'inner' | 'outer' overrides the vehicle type's lane)
//   drive(handle, [{ x, z }, …], { cruise })   AI drives through those points (road route), then stops
//   wander(handle, { cruise })                 AI drives around for ever (a runaway, gang cars)
//   info(handle) → { x, z, speed, ok, health, arrived } | null
//   spawnPerson({ x, z }, archetype) → handle   removePerson(handle)
//   update(dt)    drives the mission cars, animates the waiting people   (index.js, every frame)
//   clear()       everything goes away (step / mission over); wrecks stay until he is far away
//
// Mission vehicles use the shared fleet (src/entities/vehicles/fleet.js) with driver = 'mission'
// (the traffic feature only drives / removes driver 'ai') and tags.noBoard (Shoumik cannot take
// them). They drive with the same AI as traffic (src/entities/vehicles/driver.js), racers and
// runaways through red lights. People come from the shared crowd. Numbers: settings.actors.

import { Rng } from '../../core/rng.js';
import { DIRS, opposite } from '../../world/roads.js';
import { Driver } from '../../entities/vehicles/driver.js';
import { buildLook } from '../../entities/people/looks.js';
import { newPose } from '../../entities/people/skeleton.js';
import { idle } from '../../entities/people/animLocomotion.js';

export function createActors(game, fleet, crowd, settings) {
  const S = settings.actors || {};
  const traffic = game.config.get('traffic');
  const peds = game.config.get('pedestrians');
  const roads = game.world.roads;
  const rng = new Rng((game.config.get('world').seed ^ 0x6d15) >>> 0);
  const driver = new Driver(game, traffic, rng);
  const items = new Map(); // handle → { kind, v | person, arrived, pose, t }
  const leftovers = new Set(); // wrecked mission cars, removed once he is far away
  let next = 1;

  /** The road lane spot nearest to (x, z), facing as close to `heading` as the road allows. */
  function onRoad(x, z, heading, laneOffset) {
    const n = roads.nearestSegment(x, z);
    if (!n) return null;
    let { c, r, d } = n;
    let t = n.t;
    const D = DIRS[d];
    if (heading != null && Math.sin(heading) * D.fx + Math.cos(heading) * D.fz < 0) { c += D.dc; r += D.dr; d = opposite(d); t = 1 - t; }
    const s = roads.segment(c, r, d, laneOffset);
    const u = Math.max(2, Math.min(s.len - 2, t * s.len));
    return { c, r, d, x: s.ax + s.fx * u, z: s.az + s.fz * u, heading: Math.atan2(s.fx, s.fz) };
  }

  function addRider(v) {
    if (v.T.closed) return;
    const table = traffic.riderArchetypes[v.type] || traffic.riderArchetypes.default;
    const arch = peds.archetypes[rng.weighted(table)];
    if (arch) fleet.setRider(v, buildLook(arch, peds.palettes, rng));
  }

  /** Put an AI brain on a mission car: through `targets` (route) or wandering (none). */
  function brain(it, targets, cruise) {
    const v = it.v;
    const spot = onRoad(v.x, v.z, v.heading, 0);
    if (!spot) return false;
    const o = { cruise: v.T.cruise * (cruise ?? 1), ignoreSignals: S.ignoreSignals !== false };
    if (targets) {
      let J = { c: spot.c + DIRS[spot.d].dc, r: spot.r + DIRS[spot.d].dr };
      const route = [];
      for (const p of targets) {
        const T = roads.nearestJunction(p.x, p.z);
        if (!T) continue;
        const path = roads.route(J.c, J.r, T.c, T.r);
        if (!path) continue;
        route.push(...path);
        J = T;
      }
      // Stop a little before the end of the last segment (like a hired ride).
      let c = spot.c, r = spot.r, d = spot.d;
      for (const step of route) { c += DIRS[d].dc; r += DIRS[d].dr; d = step; }
      o.route = route;
      o.stopU = Math.max(v.T.size[0], roads.segment(c, r, d, 0).len - (S.stopBack ?? 8));
    }
    v.driver = 'mission';
    driver.attach(v, spot.c, spot.r, spot.d, o);
    it.arrived = false;
    return true;
  }

  return {
    spawnVehicle(type, pos, { heading = null, rider = false, color = null, lane: laneName = null } = {}) {
      const T = fleet.cfg.types[type];
      if (!T) return null;
      const lane = traffic.lanes[laneName || T.lane] ?? traffic.lanes.inner;
      const spot = onRoad(pos.x, pos.z, heading, lane) || { x: pos.x, z: pos.z, heading: heading || 0 };
      const v = fleet.create(type, { x: spot.x, z: spot.z, heading: spot.heading, color });
      if (!v) return null;
      v.driver = 'mission';
      v.tags.noBoard = true;
      v.tags.mission = true;
      if (rider) addRider(v);
      const h = next++;
      items.set(h, { kind: 'vehicle', v, arrived: false });
      return h;
    },
    drive(h, targets, { cruise } = {}) { const it = items.get(h); return !!it && it.kind === 'vehicle' && brain(it, targets, cruise); },
    wander(h, { cruise } = {}) { const it = items.get(h); return !!it && it.kind === 'vehicle' && brain(it, null, cruise); },
    info(h) {
      const it = items.get(h);
      if (!it || it.kind !== 'vehicle' || it.v.removed) return null;
      const v = it.v;
      return { x: v.x, z: v.z, speed: v.speed, ok: v.state === 'ok', health: v.health, arrived: it.arrived };
    },
    spawnPerson(pos, archetype) {
      const arch = peds.archetypes[archetype] || peds.archetypes[S.person || 'office_man'];
      if (!arch || !crowd) return null;
      const pose = newPose();
      const person = crowd.add(buildLook(arch, peds.palettes, rng), pose);
      person.x = pos.x; person.z = pos.z;
      person.y = person.groundY = game.world.heightAt(pos.x, pos.z);
      const p = game.player?.position;
      person.heading = p ? Math.atan2(p.x - pos.x, p.z - pos.z) : 0;
      const h = next++;
      items.set(h, { kind: 'person', person, pose, t: rng.range(0, 10) });
      return h;
    },
    removePerson(h) {
      const it = items.get(h);
      if (it?.kind === 'person') crowd.remove(it.person);
      items.delete(h);
    },
    update(dt) {
      for (const it of items.values()) {
        if (it.kind === 'person') { it.t += dt; idle(it.pose, it.t); continue; }
        const v = it.v;
        if (v.removed || v.state !== 'ok') { v.brain = null; continue; }
        if (v.brain && driver.update(v, dt) === 'arrived') it.arrived = true;
      }
      const p = game.player?.position;
      if (!p) return;
      for (const v of leftovers) {
        if (v.removed) { leftovers.delete(v); continue; }
        if (Math.hypot(v.x - p.x, v.z - p.z) > (S.cleanupDistance ?? 90)) { fleet.remove(v); leftovers.delete(v); }
      }
    },
    clear() {
      for (const it of items.values()) {
        if (it.kind === 'person') { crowd.remove(it.person); continue; }
        const v = it.v;
        if (v.removed) continue;
        v.brain = null;
        v.input.throttle = 0;
        v.input.handbrake = true;
        if (v.state === 'ok' && game.player?.vehicle !== v) fleet.remove(v);
        else leftovers.add(v); // a wreck (or one he is somehow in) goes later, out of sight
      }
      items.clear();
    },
    dispose() {
      this.clear();
      for (const v of leftovers) fleet.remove(v);
      leftovers.clear();
    },
  };
}
