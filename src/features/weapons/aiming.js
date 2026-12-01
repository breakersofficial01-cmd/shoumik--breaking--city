// Aim mode (owner request 2026-12-01). Used only by ./index.js.
//
// Phones: the 🎯 নিশানা button (touchControls, a toggle) holds input.held.aim; desktop: the right
// mouse button. While aiming with a gun or a throwable, on foot:
//   - the camera goes over the shoulder and zooms by the weapon's aimFov (scope for sniper /
//     marksman), looking is slower (data/weapons.json → aim.mode.lookScale) for fine control
//   - a crosshair sits in the middle; the shot goes exactly where it points (crosshairPoint)
//   - phones: a target within aim.mode.stickyDegrees of the crosshair is hit (thumb help)
//   - heavy weapons (projectile guns = grenade launcher, and grenades / molotovs) draw their flight
//     arc and a red ring as big as the blast / fire where they will land (updateArc)
// Without aiming nothing changes: desktop free aim, phone aim assist (./index.js).
//
// Events sent: aim:available { on }  (the 🎯 button shows only while it can be used)

import * as THREE from 'three';

const DEG = Math.PI / 180;
const GRAVITY = 16;         // same as ./throwing.js
const SHELL_LIFT = 1.5;     // ./throwing.js launch(): shells start with this extra upward speed
const _dir = new THREE.Vector3();

export class Aimer {
  constructor(game, cfg, gunner) {
    this.game = game;
    this.cfg = cfg;
    this.M = cfg.aim.mode;
    this.gunner = gunner;
    this.on = false;
    this.available = null;
    // The arc: one line + a flat ring (radius 1, scaled to the blast) where it lands.
    const n = this.M.arcSteps;
    this.points = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.points, 3));
    this.line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: this.M.arcColor, transparent: true, opacity: 0.9, depthWrite: false }));
    this.line.frustumCulled = false;
    this.line.renderOrder = 10;
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: this.M.landColor, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.ring.renderOrder = 10;
    this.line.visible = this.ring.visible = false;
    game.scene.add(this.line, this.ring);
  }

  /** Can weapon w be aimed (guns and throwables)? */
  static canAim(w) { return !!w && (w.type === 'gun' || w.type === 'throw'); }

  /** Heavy = it flies in an arc (grenade launcher, grenades, molotovs). */
  static heavy(w) { return !!w && (w.type === 'throw' || !!w.projectile); }

  /**
   * Once a frame. Returns true while aiming. onFoot = on foot, alive, not frozen.
   * Tells the 🎯 button when aiming is possible and moves the camera in / out.
   */
  update(w, onFoot) {
    const can = onFoot && Aimer.canAim(w);
    if (can !== this.available) {
      this.available = can;
      this.game.events.emit('aim:available', { on: can });
    }
    const on = can && !!this.game.input.held.aim;
    this.on = on;
    this.game.cameraRig.setAim(on, { fov: (on && w.aimFov) || 1, look: this.M.lookScale });
    if (!on || !Aimer.heavy(w)) this.hideArc();
    return on;
  }

  /** Scope look (round ring) for weapons that zoom a lot. */
  scoped(w) { return this.on && (w.aimFov || 1) < this.M.scopeBelowFov; }

  /**
   * What the crosshair (middle of the screen) points at, up to the weapon's range:
   * { x, y, z, target } (target = a person / officer / helicopter under the crosshair, or null).
   * Phones while aiming: a target within stickyDegrees of the crosshair counts as under it.
   */
  crosshairPoint(w) {
    const game = this.game;
    const p = game.player;
    const cam = game.camera;
    const fwd = cam.getWorldDirection(_dir);
    const skip = Math.hypot(cam.position.x - p.position.x, cam.position.z - p.position.z) + 0.6;
    const hit = this.gunner.trace(cam.position.x, cam.position.y, cam.position.z, fwd.x, fwd.y, fwd.z, w.range + skip, skip);
    let target = hit.kind === 'target' ? hit.target : null;
    if (!target && this.on && game.input.usingTouch) {
      const flat = Math.hypot(fwd.x, fwd.z) || 1;
      target = game.targets.bestInCone(cam.position.x, cam.position.z, fwd.x / flat, fwd.z / flat, this.M.stickyDegrees * DEG,
        Math.min(w.range, this.cfg.aim.lockRange) + skip, (x) => !x.isPlayer && !x.friendly) || null;
    }
    if (target) return { x: target.x, y: target.y + target.h * 0.62, z: target.z, target };
    return { x: cam.position.x + fwd.x * hit.dist, y: cam.position.y + fwd.y * hit.dist, z: cam.position.z + fwd.z * hit.dist, target: null };
  }

  /**
   * Draw where a heavy weapon's shot will fly. aim = { dx, dy, dz, heading, tx, tz } from
   * ./index.js aimDirection (the same numbers the real shot uses), o = the muzzle.
   */
  updateArc(w, aim, o) {
    if (!this.on || !Aimer.heavy(w)) return this.hideArc();
    let x, y, z, vx, vy, vz;
    if (w.type === 'throw') {
      // Same as Molotovs.throw(): up and down to the ground at the target point.
      x = o.x; y = o.y + 0.25; z = o.z;
      const dist = Math.min(w.range, Math.hypot(aim.tx - o.x, aim.tz - o.z));
      const time = Math.max(0.45, dist / w.throwSpeed);
      const ground = this.game.world.heightAt(x + Math.sin(aim.heading) * dist, z + Math.cos(aim.heading) * dist);
      vx = (Math.sin(aim.heading) * dist) / time; vz = (Math.cos(aim.heading) * dist) / time;
      vy = ((ground - y) + 0.5 * GRAVITY * time * time) / time;
    } else {
      // Same as Molotovs.launch(): along the aim at throwSpeed, a little lift, then gravity.
      x = o.x + aim.dx * 0.6; y = o.y + aim.dy * 0.6; z = o.z + aim.dz * 0.6;
      vx = aim.dx * w.throwSpeed; vy = aim.dy * w.throwSpeed + SHELL_LIFT; vz = aim.dz * w.throwSpeed;
    }
    const world = this.game.world;
    const n = this.M.arcSteps;
    const step = this.M.arcSeconds / (n - 1);
    let used = n;
    for (let i = 0; i < n; i++) {
      this.points[i * 3] = x; this.points[i * 3 + 1] = y; this.points[i * 3 + 2] = z;
      const ground = world.heightAt(x, z);
      if (i > 0 && (y <= ground || world.collision.isBlocked(x, z, 0.15))) {
        this.points[i * 3 + 1] = Math.max(y, ground);
        used = i + 1;
        break;
      }
      x += vx * step; z += vz * step; y += vy * step - 0.5 * GRAVITY * step * step; vy -= GRAVITY * step;
    }
    const geo = this.line.geometry;
    geo.setDrawRange(0, used);
    geo.attributes.position.needsUpdate = true;
    const e = (used - 1) * 3;
    this.ring.position.set(this.points[e], world.heightAt(this.points[e], this.points[e + 2]) + 0.06, this.points[e + 2]);
    this.ring.scale.setScalar(w.blastRadius || w.fireRadius || 1.5);
    this.line.visible = this.ring.visible = true;
  }

  hideArc() {
    if (this.line.visible) this.line.visible = this.ring.visible = false;
  }

  dispose() {
    this.game.cameraRig.setAim(false);
    this.line.removeFromParent();
    this.ring.removeFromParent();
    this.line.geometry.dispose();
    this.line.material.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
  }
}
