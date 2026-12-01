// Flying wrecks and thrown people (Jolt extras). Used only by ./index.js.
// Numbers: data/physics.json → wrecks, people.
//
// Wrecks: a vehicle that explodes becomes a Jolt box of its size for a few seconds: it flies up,
// spins and lands — maybe on its roof or side — and then lies like that (vehicle.flightQuat; the
// fleet skips its own physics while vehicle.flight is set and drops the rotation when something
// pushes the wreck again).
// People: crowd people near a blast get a Jolt capsule; their body is drawn where the capsule is,
// tumbling (person.fly, read by entities/people/crowd.js and real/realPeople.js). On landing the
// body turns upright (the person's own 'down' pose lies on the ground), stays a moment, then eases
// back to where the person really is and person.fly is removed.

import * as THREE from 'three';

const _q = new THREE.Quaternion();
const _y = new THREE.Quaternion();
const _up = new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const UP = new THREE.Vector3(0, 1, 0);

export class Flights {
  /** @param {object} ctx { game, cfg (physics.json), world (JoltWorld), rng, fleet } */
  constructor(ctx) {
    this.ctx = ctx;
    this.wrecks = [];
    this.people = [];
    this.thrown = 0;
    this.flown = 0;
  }

  get active() { return this.wrecks.length > 0 || this.people.some((f) => f.id); }

  // ---------------------------------------------------------------- wrecks
  launch(v) {
    const { world, rng, cfg } = this.ctx;
    const W = cfg.wrecks;
    if (!v || v.flight || v.removed) return;
    const [L, Wd, H] = v.T.size;
    const hy = H / 2;
    _y.setFromAxisAngle(UP, v.heading);
    const id = world.addBox(Wd / 2, hy, L / 2, { x: v.x, y: (v.y || 0) + hy + 0.05, z: v.z }, _y, { restitution: W.restitution, friction: W.friction });
    if (!id) return;
    const heavy = W.heavy.types.includes(v.type);
    const up = rng.range(W.up[0], W.up[1]) * (heavy ? W.heavy.upShare : 1);
    const spin = () => rng.range(W.spin[0], W.spin[1]) * (rng.chance(0.5) ? 1 : -1) * (heavy ? W.heavy.spinShare : 1);
    const a = rng.range(0, Math.PI * 2);
    world.setVelocity(id, { x: Math.sin(a) * W.out + (v.vx || 0) * 0.5, y: up, z: Math.cos(a) * W.out + (v.vz || 0) * 0.5 }, { x: spin(), y: spin() * 0.5, z: spin() });
    v.flight = { id };
    v.flightQuat = { x: _y.x, y: _y.y, z: _y.z, w: _y.w };
    this.wrecks.push({ v, id, hy, t: 0, pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 }, maxY: 0 });
    this.flown++;
  }

  updateWrecks(dt) {
    const { world, cfg } = this.ctx;
    for (let i = this.wrecks.length - 1; i >= 0; i--) {
      const f = this.wrecks[i], v = f.v;
      f.t += dt;
      if (v.removed) { world.remove(f.id); this.wrecks.splice(i, 1); continue; }
      world.pose(f.id, f.pos, f.quat);
      _q.set(f.quat.x, f.quat.y, f.quat.z, f.quat.w);
      _up.set(0, f.hy, 0).applyQuaternion(_q);
      v.x = f.pos.x - _up.x; v.y = f.pos.y - _up.y; v.z = f.pos.z - _up.z;
      _e.setFromQuaternion(_q);
      v.heading = _e.y;
      v.flightQuat.x = f.quat.x; v.flightQuat.y = f.quat.y; v.flightQuat.z = f.quat.z; v.flightQuat.w = f.quat.w;
      v.vx = v.vz = v.speed = v.forwardSpeed = 0;
      f.maxY = Math.max(f.maxY, v.y - this.ctx.game.world.heightAt(v.x, v.z));
      if ((f.t > 0.4 && !world.active(f.id)) || f.t > cfg.wrecks.maxSeconds) {
        world.remove(f.id);
        v.flight = null;           // lies where it landed (flightQuat stays)
        v.airborne = false;
        v.vy = 0;
        this.wrecks.splice(i, 1);
        this.lastLanding = { maxY: f.maxY, upright: _up.y / f.hy };
      }
    }
  }

  // ---------------------------------------------------------------- people
  throwPeople(x, z, radius, max) {
    const { game, world, rng, cfg } = this.ctx;
    const P = cfg.people;
    const crowd = game.crowd;
    if (!crowd || max <= 0) return;
    const near = [];
    for (const p of crowd.people) {
      if (!p.anim || !p.visible || p.fly) continue; // vehicle riders have no animator: they stay seated
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < radius * P.radiusShare) near.push([d, p]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [d, p] of near.slice(0, max)) {
      const lift = P.halfHeight + P.radius;
      const id = world.addCapsule(P.halfHeight, P.radius, { x: p.x, y: (p.groundY ?? p.y) + lift + 0.05, z: p.z }, { restitution: 0.1, friction: 0.8 });
      if (!id) break;
      const dx = (p.x - x) / (d || 1), dz = (p.z - z) / (d || 1);
      const k = 1 - d / (radius * P.radiusShare + 0.01);
      const out = rng.range(P.out[0], P.out[1]) * (0.5 + k), up = rng.range(P.up[0], P.up[1]) * (0.5 + k);
      world.setVelocity(id, { x: dx * out, y: up, z: dz * out }, { x: rng.range(-P.spin, P.spin), y: rng.range(-1, 1), z: rng.range(-P.spin, P.spin) });
      const yaw = new THREE.Quaternion().setFromAxisAngle(UP, p.heading);
      p.fly = { x: p.x, y: p.groundY ?? p.y, z: p.z, quat: yaw.clone() };
      this.people.push({ p, id, lift, yaw, t: 0, state: 'fly', pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 } });
      this.thrown++;
    }
  }

  updatePeople(dt) {
    const { world, cfg, game } = this.ctx;
    const P = cfg.people;
    const crowd = game.crowd;
    for (let i = this.people.length - 1; i >= 0; i--) {
      const f = this.people[i], p = f.p, fly = p.fly;
      f.t += dt;
      if (!crowd?.people.has(p) || !fly) { if (f.id) world.remove(f.id); if (p) p.fly = null; this.people.splice(i, 1); continue; }
      if (f.state === 'fly') {
        world.pose(f.id, f.pos, f.quat);
        _q.set(f.quat.x, f.quat.y, f.quat.z, f.quat.w);
        _up.set(0, f.lift, 0).applyQuaternion(_q);
        fly.x = f.pos.x - _up.x; fly.y = f.pos.y - _up.y; fly.z = f.pos.z - _up.z;
        fly.quat.copy(_q).multiply(f.yaw);
        if ((f.t > 0.4 && !world.active(f.id)) || f.t > P.maxSeconds) {
          world.remove(f.id);
          f.id = 0;
          f.state = 'hold';
          f.t = 0;
          _e.setFromQuaternion(fly.quat);
          f.rest = new THREE.Quaternion().setFromAxisAngle(UP, _e.y);
          f.from = { x: fly.x, z: fly.z };
        }
      } else {
        // Upright again (the 'down' pose lies on the ground), on the ground where it landed.
        fly.quat.slerp(f.rest, Math.min(1, dt * 8));
        const g = game.world.heightAt(fly.x, fly.z);
        fly.y += (g - fly.y) * Math.min(1, dt * 10);
        if (f.state === 'hold' && f.t > P.holdSeconds) { f.state = 'return'; f.t = 0; }
        if (f.state === 'return') {
          const k = Math.min(1, f.t / P.returnSeconds);
          fly.x = f.from.x + (p.x - f.from.x) * k;
          fly.z = f.from.z + (p.z - f.from.z) * k;
          if (k >= 1) { p.fly = null; this.people.splice(i, 1); }
        }
      }
    }
  }

  update(dt) {
    this.updateWrecks(dt);
    this.updatePeople(dt);
  }

  clear() {
    const world = this.ctx.world;
    for (const f of this.wrecks) { world.remove(f.id); f.v.flight = null; f.v.airborne = false; }
    for (const f of this.people) { if (f.id) world.remove(f.id); f.p.fly = null; }
    this.wrecks = [];
    this.people = [];
  }
}
