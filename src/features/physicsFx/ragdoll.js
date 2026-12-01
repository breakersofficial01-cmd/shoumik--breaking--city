// One real ragdoll (Jolt extras, 2026-12-01). Used only by ./flights.js.
// Numbers: data/physics.json → ragdoll (parts, joints, speeds).
//
// Built from a 3D person's CURRENT pose (src/entities/people/real/realPeople.js slot): every part
// is a Jolt capsule from its bone to the tip bone, joined to its parent part by a hinge (elbows,
// knees: they only bend the natural way) or a cone joint (neck, shoulders, hips). The pieces of one
// ragdoll never collide with each other. Each frame the driven bones get the rotation of their
// capsule (times the offset measured at the start), the hips also its position; bones in between
// (chest, shoulders, hands, feet) keep the pose they had. realPeople.js calls apply(slot) instead
// of playing an animation while person.ragdoll is set.
//
// Model space of the people: +z = forward, +x = the person's LEFT, y = up. Hinge angles are around
// the person's left axis: positive = the shin goes back (knee), negative = the forearm comes forward.

import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _v = new THREE.Vector3();
const DEG = Math.PI / 180;

export class Ragdoll {
  /**
   * @param {object} ctx   { world (JoltWorld), cfg (physics.json), rng }
   * @param {object} slot  realPeople slot ({ root, body })
   * @param {object} p     the crowd person
   * @param {{x:number, z:number, k:number, hit?:object}} blast  where the blast was; k = 0..1 (1 = in the
   *   middle). Hit by a vehicle instead (2026-12-01): { hit: { vx, vz, speed, side } } — see pushByVehicle().
   */
  constructor(ctx, slot, p, blast) {
    this.ctx = ctx;
    this.slot = slot;
    this.person = p;
    const R = ctx.cfg.ragdoll;
    const world = ctx.world, rng = ctx.rng;
    const sk = slot.body.skeleton;
    slot.root.updateMatrixWorld(true);
    const rootQ = slot.root.getWorldQuaternion(new THREE.Quaternion());
    this.left = new THREE.Vector3(1, 0, 0).applyQuaternion(rootQ);   // the person's left (hinge axis)
    this.group = world.noSelfCollision(R.parts.length);
    this.parts = [];
    this.byId = new Map();
    R.parts.forEach((P, i) => {
      const bone = sk.getBoneByName(P.bone);
      if (!bone) return;
      bone.getWorldPosition(_a);
      const bq = bone.getWorldQuaternion(new THREE.Quaternion());
      if (P.tip) sk.getBoneByName(P.tip).getWorldPosition(_b);
      else _b.copy(UP).applyQuaternion(bq).multiplyScalar(P.tipLength).add(_a);
      const dir = _b.clone().sub(_a);
      const len = Math.max(0.05, dir.length());
      dir.normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
      const centre = _a.clone().add(_b).multiplyScalar(0.5);
      const id = world.addCapsule(Math.max(0.02, len / 2 - P.radius), P.radius, centre,
        { group: { filter: this.group.filter, id: this.group.id, sub: i }, damping: R.damping, friction: R.friction, restitution: R.restitution }, q);
      if (!id) return;
      const qInv = q.clone().invert();
      const part = {
        id, def: P, bone, start: _a.clone(), dir, centre0: centre, qInv0: qInv,
        offset: qInv.clone().multiply(bq),                              // body rotation → bone rotation
        hipOffset: P.bone === 'Hips' ? _a.clone().sub(centre).applyQuaternion(qInv) : null,
        pos: { x: centre.x, y: centre.y, z: centre.z }, quat: { x: q.x, y: q.y, z: q.z, w: q.w },
      };
      this.parts.push(part);
      this.byId.set(P.id, part);
    });
    this.ok = this.parts.length === R.parts.length;
    // Joints at the child part's bone. rel* = the joint point in each part's own frame (for check()).
    this.joints = [];
    for (const J of R.joints) {
      const c = this.byId.get(J.part), par = this.byId.get(J.parent);
      if (!c || !par) continue;
      const axis = this.left.clone();
      let cid;
      if (J.type === 'hinge') {
        const normal = c.dir.clone().sub(axis.clone().multiplyScalar(c.dir.dot(axis))).normalize();
        cid = world.hinge(par.id, c.id, c.start, axis, normal, J.limits[0] * DEG, J.limits[1] * DEG);
      } else {
        const plane = axis.clone().sub(c.dir.clone().multiplyScalar(axis.dot(c.dir))).normalize();
        cid = world.swingTwist(par.id, c.id, c.start, c.dir, plane, [J.cone[0] * DEG, J.cone[1] * DEG], [J.twist[0] * DEG, J.twist[1] * DEG]);
      }
      if (!cid) continue;
      this.joints.push({
        cid, def: J, child: c, parent: par,
        relParent: c.start.clone().sub(par.centre0).applyQuaternion(par.qInv0),
        relChild: c.start.clone().sub(c.centre0).applyQuaternion(c.qInv0),
      });
    }
    const pel = this.byId.get('pelvis');
    if (blast.hit) this.pushByVehicle(blast.hit);
    else {
      // Thrown away from the blast (every piece the same push + a little spin on the hips).
      const dx = p.x - blast.x, dz = p.z - blast.z, d = Math.hypot(dx, dz) || 1;
      const out = rng.range(R.out[0], R.out[1]) * (0.5 + blast.k), up = rng.range(R.up[0], R.up[1]) * (0.5 + blast.k);
      const spin = { x: rng.range(-R.spin, R.spin), y: rng.range(-R.spin, R.spin) * 0.5, z: rng.range(-R.spin, R.spin) };
      for (const part of this.parts) {
        world.setVelocity(part.id, { x: (dx / d) * out + rng.range(-0.5, 0.5), y: up + rng.range(-0.5, 0.5), z: (dz / d) * out + rng.range(-0.5, 0.5) }, part === pel ? spin : null);
      }
    }
    this.moving = true;
    this.t = 0;
    this.anchor = { x: p.x, y: p.groundY ?? p.y, z: p.z }; // where the body lies (root + shadow)
    this.maxGap = 0;
  }

  /**
   * Hit by a vehicle (2026-12-01). The car sweeps the legs: low pieces get more of its speed than the
   * head, and at speed the legs are also scooped up and the hips spun round the person's sideways
   * axis — so a slow car shoves him over and a fast one throws him up and over the bonnet. A hit
   * off-centre (side = -1 / 1) adds a sideways push. Numbers: data/physics.json → ragdoll.vehicleHit.
   * @param {{vx:number, vz:number, speed:number, side:number}} hit  the vehicle's velocity at impact
   */
  pushByVehicle(hit) {
    const V = this.ctx.cfg.ragdoll.vehicleHit, world = this.ctx.world, rng = this.ctx.rng;
    const sp = Math.max(0.1, hit.speed);
    const dx = hit.vx / sp, dz = hit.vz / sp;                   // the car's direction
    const k = Math.max(0, Math.min(1, (sp - V.minSpeed) / (V.fullSpeed - V.minSpeed)));
    const lerp = (r) => r[0] + (r[1] - r[0]) * k;
    const up = lerp(V.up), side = lerp(V.side) * (hit.side || 0);
    const sx = dz, sz = -dx;                                    // sideways (right of the car)
    const spin = V.spin * k;
    for (const part of this.parts) {
      const kind = part.def.id.replace(/[LR]$/, '');
      const bias = V.bias[kind] ?? 0;                          // legs > hips > chest > head
      const share = V.share + bias * k;
      const lift = up * (V.liftBias[kind] ?? 1) + rng.range(-0.3, 0.3);
      world.setVelocity(part.id, {
        x: dx * sp * share + sx * side + rng.range(-0.3, 0.3),
        y: lift,
        z: dz * sp * share + sz * side + rng.range(-0.3, 0.3),
      }, part.def.id === 'pelvis' ? { x: -dz * spin, y: rng.range(-1, 1) * k, z: dx * spin } : null); // ω = dir × up: the legs swing forward
    }
  }

  /** Read the capsules (while moving). Returns true while any piece still moves. */
  read(dt) {
    const world = this.ctx.world;
    this.t += dt;
    let any = false;
    for (const part of this.parts) {
      world.pose(part.id, part.pos, part.quat);
      if (world.active(part.id)) any = true;
    }
    const pel = this.byId.get('pelvis');
    if (pel) { this.anchor.x = pel.pos.x; this.anchor.z = pel.pos.z; }
    return any;
  }

  /** Stop the physics: remove joints and capsules, keep the last pose (lies still, costs nothing). */
  rest() {
    if (!this.moving) return;
    const world = this.ctx.world;
    for (const j of this.joints) world.removeConstraint(j.cid);
    for (const part of this.parts) world.remove(part.id);
    this.moving = false;
  }

  /** Pose the slot's bones from the pieces (called by realPeople.js after it placed the root). */
  apply() {
    const cache = this.cache || (this.cache = new Map());
    cache.clear();
    const worldQ = (bone) => {
      let q = cache.get(bone);
      if (q) return q;
      q = new THREE.Quaternion();
      if (bone.parent?.isBone) q.copy(worldQ(bone.parent)).multiply(bone.quaternion);
      else bone.parent.getWorldQuaternion(q);
      cache.set(bone, q);
      return q;
    };
    for (const part of this.parts) {           // parents come before children in data/physics.json
      const b = part.bone;
      _q.set(part.quat.x, part.quat.y, part.quat.z, part.quat.w);
      const target = _q.clone().multiply(part.offset);
      _pq.copy(worldQ(b.parent)).invert();
      b.quaternion.copy(_pq.multiply(target));
      cache.set(b, target);
      if (part.hipOffset) {
        _v.copy(part.hipOffset).applyQuaternion(_q).add(_b.set(part.pos.x, part.pos.y, part.pos.z));
        b.parent.updateMatrixWorld(true);
        b.position.copy(b.parent.worldToLocal(_v));
      }
    }
  }

  /** Debug / tests: the biggest gap at a joint (m) and the lowest piece above the ground (m). */
  check(heightAt) {
    const pt = (part, rel) => rel.clone().applyQuaternion(_q.set(part.quat.x, part.quat.y, part.quat.z, part.quat.w)).add(_v.set(part.pos.x, part.pos.y, part.pos.z));
    let gap = 0, low = Infinity;
    for (const j of this.joints) gap = Math.max(gap, pt(j.parent, j.relParent).distanceTo(pt(j.child, j.relChild)));
    for (const part of this.parts) low = Math.min(low, part.pos.y - part.def.radius - heightAt(part.pos.x, part.pos.z));
    this.maxGap = Math.max(this.maxGap, gap);
    return { gap, low };
  }

  dispose() { this.rest(); }
}
