// Passenger flights (Roadmap 2 S10): ride the airliner between the airport and Sonali Town. Used
// only by the airport feature. Numbers: data/airport.json → flights (+ each field's 'flight' block),
// fare data/economy.json → fares.plane, cabin data/transit.json → cabins.plane.
//
//   Airliner          one passenger plane (code-built twin jet) that looks like a transit UNIT to
//                     the shared ride code: { id, kind: 'plane', cabin, mesh, pose(out), outsideY(),
//                     forward(), speed() } — so the Rider (HUD, inside / outside view, fade) and
//                     the Passengers (people in the seats) work as on the buses, MRT and launch.
//   makeRoute(from, to, F, field)   the path: taxi out → take-off roll → climb → a sightseeing loop
//                     over the city (F.via, junction units) → approach → touchdown → landing roll →
//                     taxi in → the stand; corners rounded (ground / air radius), each point has a
//                     speed, so the plane speeds up and slows down along it.
//   Flight            moves an airliner along a route: phase ('board' 'taxi' 'roll' 'climb'
//                     'cruise' 'approach' 'landing' 'taxiIn' 'arrived'), pitch from the climb, bank
//                     from the turns; skip() jumps to the stand.

import { buildPlaneModel, disposePlaneModel } from '../../entities/aircraft/planeModels.js';
import { getCabin } from '../../entities/transit/cabin.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let ids = 1;

export class Airliner {
  constructor(game, A) {
    this.game = game;
    this.id = `airliner-${ids++}`;
    this.kind = 'plane';
    this.m = buildPlaneModel('airliner', A);
    this.mesh = this.m.group;
    this.cabin = getCabin(game, 'plane');
    this.x = 0; this.y = 0; this.z = 0; this.heading = 0;
    this.pitch = 0; this.roll = 0; this.v = 0;
    this.time = 0;
    game.scene.add(this.mesh);
  }

  get position() { return this; }
  get vx() { return Math.sin(this.heading) * this.v; }
  get vz() { return Math.cos(this.heading) * this.v; }

  place(x, y, z, heading) {
    this.x = x; this.y = y; this.z = z; this.heading = heading;
    this.pitch = this.roll = this.v = 0;
    this.sync(0);
  }

  pose(out = {}) { out.x = this.x; out.y = this.y; out.z = this.z; out.heading = this.heading; return out; }
  outsideY() { return this.game.world.heightAt(this.x, this.z); }
  forward() { return this.heading; }
  speed() { return this.v; }

  sync(dt) {
    this.time += dt;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.set(-this.pitch, this.heading, this.roll);
    this.m.beacon.visible = Math.floor(this.time * 1.2) % 2 === 0;
  }

  dispose() { disposePlaneModel(this.m); }
}

/**
 * The route from field `from` to field `to` (fields = { def, frame }), as dense points
 * [{ x, y, z, v, phase, s }] in world metres. `toWorldCR(col, row)` turns junction units to metres.
 */
export function makeRoute(from, to, F, toWorldCR) {
  const P = [];
  const add = (w, y, v, phase, air = false) => P.push({ x: w.x, y, z: w.z, v, phase, air });
  const fa = from.frame, ta = to.frame, A = from.def.flight, B = to.def.flight;
  for (const [x, z] of A.taxiOut) add(fa.toWorld(x, z), fa.y, F.taxiSpeed, 'taxi');
  const [tx, tz] = A.takeoff.from, [dx, dz] = A.takeoff.dir;
  add(fa.toWorld(tx, tz), fa.y, F.taxiSpeed, 'roll');
  add(fa.toWorld(tx + dx * F.rollLength, tz + dz * F.rollLength), fa.y, F.rotateSpeed, 'climb');
  const out = F.rollLength + F.climbLength;
  add(fa.toWorld(tx + dx * out, tz + dz * out), fa.y + F.climbAltitude, F.climbSpeed, 'cruise', true);
  const cruiseY = Math.max(fa.y, ta.y) + F.cruiseAltitude;
  for (const [c, r] of F.via?.[`${from.id}-${to.id}`] || []) add(toWorldCR(c, r), cruiseY, F.cruiseSpeed, 'cruise', true);
  const [ux, uz] = B.landing.touchdown, [lx, lz] = B.landing.dir;
  add(ta.toWorld(ux - lx * F.approachDistance, uz - lz * F.approachDistance), ta.y + F.approachAltitude, F.approachSpeed, 'approach', true);
  add(ta.toWorld(ux, uz), ta.y, F.touchdownSpeed, 'landing');
  add(ta.toWorld(ux + lx * F.rolloutLength, uz + lz * F.rolloutLength), ta.y, F.taxiSpeed, 'taxiIn');
  for (const [x, z] of B.taxiIn) add(ta.toWorld(x, z), ta.y, F.taxiSpeed, 'taxiIn');
  P[P.length - 1].v = 3;
  return smooth(P, F);
}

/** Round every corner (quadratic curve through the corner point), then measure the length. */
function smooth(P, F) {
  const out = [P[0]];
  for (let i = 1; i + 1 < P.length; i++) {
    const a = P[i - 1], p = P[i], b = P[i + 1];
    const l0 = Math.hypot(p.x - a.x, p.z - a.z), l1 = Math.hypot(b.x - p.x, b.z - p.z);
    const want = p.air || b.air ? F.airCorner : F.groundCorner;
    const r = Math.min(want, l0 * 0.45, l1 * 0.45);
    if (r < 0.5 || l0 < 0.01 || l1 < 0.01) { out.push(p); continue; }
    const e = { x: p.x - ((p.x - a.x) / l0) * r, z: p.z - ((p.z - a.z) / l0) * r, y: p.y + (a.y - p.y) * (r / l0), v: p.v + (a.v - p.v) * (r / l0) };
    const x = { x: p.x + ((b.x - p.x) / l1) * r, z: p.z + ((b.z - p.z) / l1) * r, y: p.y + (b.y - p.y) * (r / l1), v: p.v + (b.v - p.v) * (r / l1) };
    const turn = Math.abs(wrap(Math.atan2(b.x - p.x, b.z - p.z) - Math.atan2(p.x - a.x, p.z - a.z)));
    const n = Math.max(2, Math.ceil(turn * 8));
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      out.push({
        x: u * u * e.x + 2 * u * t * p.x + t * t * x.x,
        z: u * u * e.z + 2 * u * t * p.z + t * t * x.z,
        y: u * u * e.y + 2 * u * t * p.y + t * t * x.y,
        v: e.v + (x.v - e.v) * t,
        phase: t < 0.5 ? a.phase : p.phase,
      });
    }
  }
  out.push(P[P.length - 1]);
  let s = 0;
  out[0].s = 0;
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1], b = out[i];
    s += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    b.s = s;
  }
  return out;
}

export class Flight {
  /** Move `plane` along `route` (F = data/airport.json → flights). */
  constructor(plane, route, F) {
    this.plane = plane;
    this.route = route;
    this.F = F;
    this.total = route[route.length - 1].s;
    this.s = 0;
    this.i = 0;
    this.wait = F.boardSeconds;
    this.phase = 'board';
    this.place(0);
    plane.heading = this.headingAt(0);
    plane.sync(0);
  }

  /** Index of the segment that holds distance s (moves forward from the last one). */
  seek(s) {
    const R = this.route;
    while (this.i + 1 < R.length - 1 && R[this.i + 1].s < s) this.i++;
    while (this.i > 0 && R[this.i].s > s) this.i--;
    return this.i;
  }

  headingAt(i) {
    const R = this.route, a = R[Math.min(i, R.length - 2)], b = R[Math.min(i, R.length - 2) + 1];
    return Math.atan2(b.x - a.x, b.z - a.z);
  }

  place(s) {
    const R = this.route, i = this.seek(s), a = R[i], b = R[i + 1] || a;
    const len = Math.max(1e-6, b.s - a.s), t = clamp((s - a.s) / len, 0, 1);
    const pl = this.plane;
    pl.x = a.x + (b.x - a.x) * t;
    pl.y = a.y + (b.y - a.y) * t;
    pl.z = a.z + (b.z - a.z) * t;
    pl.v = Math.max(3, a.v + (b.v - a.v) * t);
    const flat = Math.hypot(b.x - a.x, b.z - a.z);
    return { heading: Math.atan2(b.x - a.x, b.z - a.z), pitch: Math.atan2(b.y - a.y, Math.max(0.01, flat)), phase: a.phase };
  }

  get arrived() { return this.phase === 'arrived'; }

  update(dt) {
    const pl = this.plane;
    if (this.phase === 'arrived') { pl.v = 0; pl.sync(dt); return; }
    if (this.wait > 0) { this.wait -= dt; pl.sync(dt); return; }
    this.s = Math.min(this.total, this.s + Math.max(3, pl.v) * dt);
    const q = this.place(this.s);
    const turn = wrap(q.heading - pl.heading);
    const yawRate = dt > 0 ? turn / dt : 0;
    pl.heading = wrap(pl.heading + turn * Math.min(1, dt * 6));
    const air = pl.y - pl.game.world.heightAt(pl.x, pl.z) > 2;
    pl.pitch += ((air || q.phase === 'climb' ? q.pitch * 1.4 + (q.phase === 'climb' ? 0.08 : 0) : 0) - pl.pitch) * Math.min(1, dt * 2);
    const wantRoll = air ? clamp(-yawRate * 1.6, -this.F.maxBank, this.F.maxBank) : 0;
    pl.roll += (wantRoll - pl.roll) * Math.min(1, dt * 1.5);
    this.phase = q.phase;
    if (this.s >= this.total - 0.01) { this.phase = 'arrived'; pl.pitch = pl.roll = 0; }
    pl.sync(dt);
  }

  /** Jump to the stand (the ⏩ button, under a fade). */
  skip() {
    this.wait = 0;
    this.s = this.total;
    const q = this.place(this.total);
    this.plane.heading = q.heading;
    this.plane.pitch = this.plane.roll = 0;
    this.phase = 'arrived';
    this.plane.sync(0);
  }

  /** Seconds left in the air (rough, for the HUD). */
  secondsLeft() {
    const R = this.route;
    let t = 0;
    for (let i = this.seek(this.s); i + 1 < R.length; i++) t += (R[i + 1].s - Math.max(R[i].s, this.s)) / Math.max(3, (R[i].v + R[i + 1].v) / 2);
    return t;
  }
}
