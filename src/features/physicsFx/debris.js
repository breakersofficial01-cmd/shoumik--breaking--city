// Explosion debris (Jolt extras). Chunks of burnt metal, concrete and glass fly out of every
// explosion, bounce off the ground and walls (Jolt boxes) and shrink away after a while.
// One InstancedMesh draws them all. Numbers: data/physics.json → debris. Used only by ./index.js.

import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

export class Debris {
  /** @param {object} ctx { game, cfg (physics.json), world (JoltWorld), rng }  @param {number} max chunks at once */
  constructor(ctx, max) {
    this.ctx = ctx;
    this.D = ctx.cfg.debris;
    this.list = [];
    this.max = max;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.2 });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, Math.max(1, max));
    this.mesh.name = 'jolt-debris';
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ctx.game.scene.add(this.mesh);
    this.colors = this.D.colors.map((h) => new THREE.Color(h));
    this.spawned = 0;
  }

  /** Throw `count` chunks out of a blast at (x, y, z). */
  spawn(x, y, z, count) {
    const { world, rng } = this.ctx;
    const D = this.D;
    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.max) this.drop(0); // the oldest goes
      const sx = rng.range(D.size[0], D.size[1]), sy = rng.range(D.size[0], D.size[1]) * 0.6, sz = rng.range(D.size[0], D.size[1]);
      const a = rng.range(0, Math.PI * 2), r = rng.range(0, 1.2);
      const pos = { x: x + Math.sin(a) * r, y: y + 0.6 + rng.range(0, 0.8), z: z + Math.cos(a) * r };
      const id = world.addBox(sx / 2, sy / 2, sz / 2, pos, null, { restitution: D.restitution, friction: D.friction });
      if (!id) break;
      const sp = rng.range(D.speed[0], D.speed[1]);
      world.setVelocity(id, { x: Math.sin(a) * sp, y: rng.range(D.up[0], D.up[1]), z: Math.cos(a) * sp },
        { x: rng.range(-D.spin, D.spin), y: rng.range(-D.spin, D.spin), z: rng.range(-D.spin, D.spin) });
      this.list.push({ id, sx, sy, sz, t: 0, color: rng.pick(this.colors), pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 } });
      this.spawned++;
    }
  }

  drop(i) {
    this.ctx.world.remove(this.list[i].id);
    this.list.splice(i, 1);
  }

  get active() { return this.list.length > 0; }

  update(dt) {
    const D = this.D, world = this.ctx.world;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      c.t += dt;
      if (c.t > D.life + D.shrink) this.drop(i);
    }
    let n = 0;
    for (const c of this.list) {
      world.pose(c.id, c.pos, c.quat);
      const k = c.t > D.life ? Math.max(0.01, 1 - (c.t - D.life) / D.shrink) : 1;
      _m.compose(_p.set(c.pos.x, c.pos.y, c.pos.z), _q.set(c.quat.x, c.quat.y, c.quat.z, c.quat.w), _s.set(c.sx * k, c.sy * k, c.sz * k));
      this.mesh.setMatrixAt(n, _m);
      this.mesh.setColorAt(n, c.color);
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  clear() {
    while (this.list.length) this.drop(this.list.length - 1);
    this.mesh.count = 0;
  }

  dispose() {
    this.clear();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
