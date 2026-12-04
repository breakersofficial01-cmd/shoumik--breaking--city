// Shells and rockets Shoumik fires from his own tank and attack helicopter (2026-12-04).
// Used only by the arsenal feature (./index.js). They fly in a straight line from the muzzle /
// rocket pod to the aim point and explode on the first thing they touch: the ground or a roof
// (top(x, z)), a wall, a vehicle, a helicopter or a person. The blast is the same as a grenade's:
// flames and hurt vehicles (fleet damage model), `explosion` (people fall, buildings catch fire,
// sound), danger:raised and the crime 'explosion'.

import * as THREE from 'three';

export class Projectiles {
  /** @param {object} ctx { game, fleet, top(x, z) } */
  constructor(ctx) {
    this.ctx = ctx;
    this.list = [];
    this.shellGeo = new THREE.SphereGeometry(0.16, 6, 4).scale(1, 1, 3);
    this.rocketGeo = new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6).rotateX(Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({ color: '#ffd08a' });
    this.rocketMat = new THREE.MeshBasicMaterial({ color: '#d8d8d0' });
    this.fired = 0;
    this.exploded = 0;
  }

  /**
   * from {x,y,z} → to {x,y,z}. o: { kind 'shell'|'rocket', speed, blastRadius, blastDamage,
   * owner (the vehicle / helicopter that fired: never hit by its own shot), smoke, flame }
   */
  fire(from, to, o) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    const p = {
      ...o, x: from.x, y: from.y, z: from.z,
      vx: (dx / d) * o.speed, vy: (dy / d) * o.speed, vz: (dz / d) * o.speed,
      life: (Math.max(d, 20) + 10) / o.speed, age: 0,
      mesh: new THREE.Mesh(o.kind === 'rocket' ? this.rocketGeo : this.shellGeo, o.kind === 'rocket' ? this.rocketMat : this.mat),
    };
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
    this.ctx.game.scene.add(p.mesh);
    this.list.push(p);
    this.fired++;
    // Muzzle flash / launch smoke.
    const fx = this.ctx.fleet.fx;
    for (let i = 0; i < (o.kind === 'rocket' ? 3 : 7); i++) {
      fx.emit('smoke', { x: from.x, y: from.y, z: from.z, vx: (dx / d) * 3 + (Math.random() - 0.5) * 2, vy: Math.random(), vz: (dz / d) * 3 + (Math.random() - 0.5) * 2, life: 1.4, size: [0.6, 2.6], color: o.smoke || '#9a958c' });
    }
    fx.emit('fire', { x: from.x, y: from.y, z: from.z, life: 0.12, size: [1.6, 0.6], color: o.flame || '#ffb347' });
    const g = this.ctx.game;
    g.events.emit('weapon:fired', { id: o.kind === 'rocket' ? 'launcher' : 'sniper', x: from.x, z: from.z });
    g.events.emit('danger:raised', { x: from.x, z: from.z, radius: 60, source: 'player' });
  }

  /** Has the projectile reached something it explodes on? */
  hits(p) {
    const { game, fleet, top } = this.ctx;
    if (p.age < 0.04) return false;                      // clear of the muzzle
    if (p.y <= top(p.x, p.z) + 0.1) return true;         // ground, roofs (heights per point)
    if (p.y < 6 && game.world.collision.isBlocked(p.x, p.z, 0.2)) return true;
    const v = fleet.nearest(p.x, p.z, 1.0, (x) => x !== p.owner && x.state !== 'wreck');
    if (v && p.y < (v.y || 0) + v.T.size[2] + 0.4) return true;
    for (const h of game.helicopters?.list || []) {
      if (h !== p.owner && Math.hypot(h.x - p.x, h.z - p.z) < 2.6 && Math.abs(h.y + 1.4 - p.y) < 2) return true;
    }
    return game.targets.within(p.x, p.z, 0.8).some((t) => !t.isPlayer && !t.dead && t.owner !== p.owner && p.y < (t.y || 0) + (t.h || 1.8));
  }

  explode(p) {
    const { game, fleet } = this.ctx;
    const y = Math.max(p.y, game.world.heightAt(p.x, p.z));
    const dm = fleet.damageModel;
    if (dm) {
      dm.fireball(p.x, y, p.z, Math.max(0.5, p.blastRadius / 8));
      dm.blast(p.x, p.z, p.blastRadius, p.blastDamage, 'player', p.owner?.circles ? p.owner : null);
    }
    // Helicopters in the blast (not the one that fired).
    for (const h of game.helicopters?.list || []) {
      if (h === p.owner) continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z, (h.y + 1.4) - y);
      if (d < p.blastRadius) game.helicopters.damage(h, p.blastDamage * 0.5 * (1 - d / p.blastRadius));
    }
    game.events.emit('explosion', { x: p.x, z: p.z, radius: p.blastRadius, power: 1, by: 'player' });
    game.events.emit('danger:raised', { x: p.x, z: p.z, radius: p.blastRadius * 5, source: 'explosion' });
    game.events.emit('crime:committed', { type: 'explosion', x: p.x, z: p.z });
    this.exploded++;
  }

  update(dt) {
    const fx = this.ctx.fleet.fx;
    for (const p of this.list) {
      // Small sub-steps so a fast shot does not jump through a wall or the ground.
      const steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy, p.vz) * dt) / 1.5));
      const h = dt / steps;
      for (let i = 0; i < steps && !p.done; i++) {
        p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
        p.age += h;
        if (this.hits(p) || p.age >= p.life) { p.done = true; this.explode(p); }
      }
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.kind === 'rocket' && !p.done) {
        fx.emit('smoke', { x: p.x, y: p.y, z: p.z, vy: 0.3, life: 1.2, size: [0.35, 1.6], color: p.smoke || '#c9c4ba' });
        fx.emit('fire', { x: p.x, y: p.y, z: p.z, life: 0.08, size: [0.5, 0.2], color: p.flame || '#ffb347' });
      }
    }
    for (const p of this.list) if (p.done) p.mesh.removeFromParent();
    this.list = this.list.filter((p) => !p.done);
  }

  dispose() {
    for (const p of this.list) p.mesh.removeFromParent();
    this.list = [];
    this.shellGeo.dispose();
    this.rocketGeo.dispose();
    this.mat.dispose();
    this.rocketMat.dispose();
  }
}
