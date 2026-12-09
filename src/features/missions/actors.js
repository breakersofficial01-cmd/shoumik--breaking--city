// Mission actors (Roadmap 4 M2): the cars and people a mission step needs — rival racers, a
// runaway motorbike, a van to tail, gang cars to wreck, a passenger waiting at the kerb.
// Steps never touch three.js or the fleet themselves; they call this small service through
// ctx.actors (runner.js), so tools/missions-check.js can run them with a fake.
//
//   spawnVehicle(type, { x, z }, { heading?, rider?, color?, lane? }) → handle | null   (on the nearest road lane;
//                lane 'inner' | 'outer' overrides the vehicle type's lane)
//   drive(handle, [{ x, z }, …], { cruise })   AI drives through those points (road route), then stops
//   wander(handle, { cruise })                 AI drives around for ever (a runaway, gang cars)
//   info(handle) → { x, z, heading, speed, ok, health, arrived } | null
//   spawnPerson({ x, z }, archetype) → handle   removePerson(handle)
//   update(dt)    drives the mission cars, animates the waiting people   (index.js, every frame)
//   clear()       everything goes away (step / mission over); wrecks stay until he is far away
// Roadmap 4 M3 (cutscenes, src/features/missions/cutscene.js):
//   spawnPerson(pos, archetype, { heading })   people now have an Animator (walk, wave, talk;
//                real 3D bodies on Medium/High)
//   walkTo(h, { x, z }, { speed, run })  straight to a mark (cutscene marks are a few metres away)
//   face(h, heading)  act(h, 'wave' | 'talk' | 'clap' | 'shout' | … | null)  place(h, pos, heading)
//   placeVehicle(h, pos, heading)  vehicleId(h)  personInfo(h) → { x, z, heading, arrived }
//   keep(h)       survives the NEXT clear() once (a cutscene actor the next step still shows);
//                 clear(true) (mission over) removes kept ones too
//
// Mission vehicles use the shared fleet (src/entities/vehicles/fleet.js) with driver = 'mission'
// (the traffic feature only drives / removes driver 'ai') and tags.noBoard (Shoumik cannot take
// them). They drive with the same AI as traffic (src/entities/vehicles/driver.js), racers and
// runaways through red lights. People come from the shared crowd. Numbers: settings.actors.

import { Rng } from '../../core/rng.js';
import { DIRS, opposite } from '../../world/roads.js';
import { Driver } from '../../entities/vehicles/driver.js';
import { buildLook } from '../../entities/people/looks.js';
import { Animator } from '../../entities/people/animator.js';

/** Turn angle `a` towards `b` by at most `k` radians (shortest way). */
function turn(a, b, k) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + Math.max(-k, Math.min(k, d));
}

export function createActors(game, fleet, crowd, settings) {
  const S = settings.actors || {};
  const traffic = game.config.get('traffic');
  const peds = game.config.get('pedestrians');
  const roads = game.world.roads;
  const rng = new Rng((game.config.get('world').seed ^ 0x6d15) >>> 0);
  const driver = new Driver(game, traffic, rng);
  const items = new Map(); // handle → { kind, v | person, arrived, anim, walk, kept }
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

  /** M3: walk a person towards its mark (straight line), turn, animate. */
  function movePerson(it, dt) {
    const P = it.person;
    let speed = 0;
    if (it.walk) {
      const dx = it.walk.x - P.x, dz = it.walk.z - P.z;
      const d = Math.hypot(dx, dz);
      const step = it.walk.speed * dt;
      if (d <= Math.max(0.05, step)) { P.x = it.walk.x; P.z = it.walk.z; it.walk = null; it.arrived = true; }
      else {
        P.x += (dx / d) * step; P.z += (dz / d) * step;
        P.heading = turn(P.heading, Math.atan2(dx, dz), dt * 8);
        speed = it.walk.speed;
      }
      P.y = P.groundY = game.world.heightAt(P.x, P.z);
    } else if (Number.isFinite(it.faceTo)) {
      P.heading = turn(P.heading, it.faceTo, dt * 5);
      if (Math.abs(Math.atan2(Math.sin(it.faceTo - P.heading), Math.cos(it.faceTo - P.heading))) < 0.01) it.faceTo = null;
    }
    it.anim.update(dt, { speed });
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
      return { x: v.x, z: v.z, heading: v.heading, speed: v.speed, ok: v.state === 'ok', health: v.health, arrived: it.arrived };
    },
    spawnPerson(pos, archetype, { heading = null } = {}) {
      const arch = peds.archetypes[archetype] || peds.archetypes[S.person || 'office_man'];
      if (!arch || !crowd) return null;
      const look = buildLook(arch, peds.palettes, rng);
      const anim = new Animator(look.dims, { idle: 'idle' });
      const person = crowd.add(look, anim.pose, anim);
      person.x = pos.x; person.z = pos.z;
      person.y = person.groundY = game.world.heightAt(pos.x, pos.z);
      const p = game.player?.position;
      person.heading = heading ?? (p ? Math.atan2(p.x - pos.x, p.z - pos.z) : 0);
      const h = next++;
      items.set(h, { kind: 'person', person, anim, walk: null, arrived: true });
      return h;
    },
    removePerson(h) {
      const it = items.get(h);
      if (it?.kind === 'person') crowd.remove(it.person);
      items.delete(h);
    },
    // ---- M3: people in cutscenes
    walkTo(h, to, { speed = null, run = false } = {}) {
      const it = items.get(h);
      if (it?.kind !== 'person' || !to) return false;
      it.walk = { x: to.x, z: to.z, speed: speed ?? (run ? S.runSpeed ?? 4.5 : S.walkSpeed ?? 1.4) };
      it.arrived = false;
      return true;
    },
    face(h, heading) { const it = items.get(h); if (it?.kind === 'person' && Number.isFinite(heading)) it.faceTo = heading; },
    act(h, name, opts = {}) {
      const it = items.get(h);
      if (it?.kind !== 'person') return false;
      if (!name) { it.anim.stop(); return true; }
      return it.anim.play(name, opts);
    },
    place(h, pos, heading = null) {
      const it = items.get(h);
      if (it?.kind !== 'person' || !pos) return;
      it.person.x = pos.x; it.person.z = pos.z;
      it.person.y = it.person.groundY = game.world.heightAt(pos.x, pos.z);
      if (Number.isFinite(heading)) { it.person.heading = heading; it.faceTo = null; }
      it.walk = null;
      it.arrived = true;
    },
    placeVehicle(h, pos, heading = null) {
      const it = items.get(h);
      if (it?.kind !== 'vehicle' || !pos || it.v.removed) return;
      const lane = traffic.lanes[it.v.T.lane] ?? traffic.lanes.inner;
      const spot = onRoad(pos.x, pos.z, heading, lane) || { x: pos.x, z: pos.z, heading: heading ?? it.v.heading };
      const v = it.v;
      v.brain = null;
      v.x = spot.x; v.z = spot.z; v.heading = spot.heading;
      v.vx = v.vz = 0; v.speed = 0;
      v.input.throttle = 0; v.input.handbrake = true;
      it.arrived = true;
    },
    vehicleId(h) { const it = items.get(h); return it?.kind === 'vehicle' ? it.v.id : null; },
    personInfo(h) {
      const it = items.get(h);
      if (it?.kind !== 'person') return null;
      return { x: it.person.x, z: it.person.z, heading: it.person.heading, arrived: it.arrived };
    },
    keep(h) { const it = items.get(h); if (it) it.kept = true; },
    update(dt) {
      for (const it of items.values()) {
        if (it.kind === 'person') { movePerson(it, dt); continue; }
        const v = it.v;
        if (v.removed || v.state !== 'ok') { v.brain = null; continue; }
        if (v.brain && driver.update(v, dt) === 'arrived') it.arrived = true;
      }
      const p = game.player?.position;
      if (!p) return;
      for (const v of leftovers) {
        if (v.removed) { leftovers.delete(v); continue; }
        // M3: a whole vehicle he was sitting in (a cutscene ride) goes as soon as he is out of it.
        const gone = v.state === 'ok' && game.player?.vehicle !== v && game.player?.mode === 'onFoot';
        if (gone || Math.hypot(v.x - p.x, v.z - p.z) > (S.cleanupDistance ?? 90)) { fleet.remove(v); leftovers.delete(v); }
      }
    },
    clear(all = false) {
      for (const [h, it] of [...items]) {
        if (it.kept && !all) { it.kept = false; continue; } // M3: kept for one more step
        items.delete(h);
        if (it.kind === 'person') { crowd.remove(it.person); continue; }
        const v = it.v;
        if (v.removed) continue;
        v.brain = null;
        v.input.throttle = 0;
        v.input.handbrake = true;
        if (v.state === 'ok' && game.player?.vehicle !== v) fleet.remove(v);
        else leftovers.add(v); // a wreck (or one he is somehow in) goes later, out of sight
      }
    },
    dispose() {
      this.clear(true);
      for (const v of leftovers) fleet.remove(v);
      leftovers.clear();
    },
  };
}
