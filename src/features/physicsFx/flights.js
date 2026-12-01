// Flying wrecks and thrown people (Jolt extras). Used only by ./index.js.
// Numbers: data/physics.json → wrecks, ragdoll.
//
// Wrecks: a vehicle that explodes becomes a Jolt box of its size for a few seconds: it flies up,
// spins and lands — maybe on its roof or side — and then lies like that (vehicle.flightQuat; the
// fleet skips its own physics while vehicle.flight is set and drops the rotation when something
// pushes the wreck again).
// People: real ragdolls (./ragdoll.js) for 3D people a blast knocked down or killed; person.ragdoll
// is read by entities/people/real/realPeople.js (bones from the pieces instead of an animation).
// A resting ragdoll keeps its pose until the person gets up (then the animations take over) or is
// removed (the dead).

import * as THREE from 'three';
import { Ragdoll } from './ragdoll.js';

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
    this.ragdolls = [];
    this.thrown = 0;
    this.flown = 0;
  }

  get active() { return this.wrecks.length > 0 || this.ragdolls.some((r) => r.moving); }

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

  // ---------------------------------------------------------------- people (real ragdolls)
  /**
   * People the blast knocked down or killed (their Animator plays 'down' — the owners of the people
   * react to the same `explosion` before this feature), drawn in 3D (Medium/High, near the camera),
   * become ragdolls: at most ragdoll.max moving at once. Everyone else falls with the normal animation.
   */
  throwPeople(x, z, radius, max) {
    const { game } = this.ctx;
    const R = this.ctx.cfg.ragdoll;
    const crowd = game.crowd;
    const free = max - this.ragdolls.filter((r) => r.moving).length;
    if (!crowd?.real || free <= 0) return;
    const cam = game.camera.position;
    const near = [];
    for (const p of crowd.people) {
      if (!p.real || p.ragdoll || !p.anim || !p.visible || p.anim.current !== 'down') continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < radius && Math.hypot(p.x - cam.x, p.z - cam.z) < R.maxDistance) near.push([d, p]);
    }
    near.sort((a, b) => a[0] - b[0]);
    for (const [d, p] of near.slice(0, free)) {
      const rd = new Ragdoll(this.ctx, p.real, p, { x, z, k: 1 - d / (radius + 0.01) });
      if (!rd.ok) { rd.dispose(); continue; }
      p.ragdoll = rd;
      this.ragdolls.push(rd);
      this.thrown++;
    }
  }

  /**
   * Hit by a vehicle (2026-12-01): a 3D person near the camera becomes a ragdoll thrown by the car
   * (Ragdoll.pushByVehicle). At most `max` ragdolls move at once: when the limit is reached the
   * OLDEST moving one is frozen in its current pose (it lies still and costs nothing).
   * @returns {boolean} true when a ragdoll was made (else the owner uses the fall animation)
   */
  hitPerson(p, hit, max) {
    const R = this.ctx.cfg.ragdoll;
    const cam = this.ctx.game.camera.position;
    if (!p?.real || p.ragdoll || !p.visible || max <= 0) return false;
    if (Math.hypot(p.x - cam.x, p.z - cam.z) > R.maxDistance) return false;
    const moving = this.ragdolls.filter((r) => r.moving);
    if (moving.length >= max) moving[0].rest();                 // oldest first (list is in order)
    const rd = new Ragdoll(this.ctx, p.real, p, { x: p.x, z: p.z, k: 0, hit });
    if (!rd.ok) { rd.dispose(); return false; }
    p.ragdoll = rd;
    this.ragdolls.push(rd);
    this.thrown++;
    this.hits = (this.hits || 0) + 1;
    return true;
  }

  /** End a ragdoll: the person plays animations again (from where the owner keeps him). */
  endRagdoll(rd) {
    rd.dispose();
    const p = rd.person;
    if (p.ragdoll === rd) p.ragdoll = null;
    if (rd.slot.person === p) {
      // Getting up: blend from the pose he lies in into the get-up animation (no snap).
      this.ctx.game.crowd?.real?.blendFromPose(rd.slot, this.ctx.cfg.ragdoll.getUpBlendSeconds ?? 0.5);
      rd.slot.mixer.stopAllAction();
      rd.slot.cur = null;
    }
  }

  updatePeople(dt) {
    const crowd = this.ctx.game.crowd;
    const R = this.ctx.cfg.ragdoll;
    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      const rd = this.ragdolls[i], p = rd.person;
      // Gone, lost its 3D body, or got up again (a survivor): back to the normal animations.
      const over = !crowd?.people.has(p) || p.real !== rd.slot || (!rd.moving && p.anim?.current !== 'down');
      if (over) { this.endRagdoll(rd); this.ragdolls.splice(i, 1); continue; }
      if (rd.moving) {
        const any = rd.read(dt);
        rd.check((x, z) => this.ctx.game.world.heightAt(x, z));
        if ((rd.t > 0.5 && !any) || rd.t > R.maxSeconds) rd.rest();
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
    for (const rd of this.ragdolls) this.endRagdoll(rd);
    this.wrecks = [];
    this.ragdolls = [];
  }
}
