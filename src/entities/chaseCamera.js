// Vice-City style chase camera: behind and slightly above the target. Drag (touch) or
// mouse moves it around; when you stop dragging it swings back behind the target. It
// pulls in instead of going through buildings. Numbers: data/camera.json.
// Thin street props (trees, poles, lamps) are NOT camera obstacles: they are hidden when they come
// right in front of the lens instead (src/world/graphics/nearFade.js, data/graphics.json → nearFade).
//
// The target is any object with { position:{x,y,z}, heading, speed }. On foot that is the
// player; the vehicles feature (Session 3) will call setTarget(vehicle, 'driving') and add
// a "driving" block to data/camera.json.

import { COLLIDE } from '../world/collision.js';
import { config } from '../core/config.js';
import { CameraDebug } from './cameraDebug.js';

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Roadmap 2 S11: how far a ray from (x, z) along (dx, dz) stays inside a room (minus its padding). */
function roomFree(R, x, z, dx, dz) {
  let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (R.x1 - R.pad - x) / dx);
  else if (dx < -1e-6) t = Math.min(t, (R.x0 + R.pad - x) / dx);
  if (dz > 1e-6) t = Math.min(t, (R.z1 - R.pad - z) / dz);
  else if (dz < -1e-6) t = Math.min(t, (R.z0 + R.pad - z) / dz);
  return Math.max(0, t);
}

export class ChaseCamera {
  constructor(camera, cameraCfg, world) {
    this.camera = camera;
    this.cfg = cameraCfg;
    this.world = world;
    this.target = null;
    this.mode = cameraCfg.onFoot;
    this.yaw = 0;
    this.pitch = this.mode.pitch;
    this.distance = this.mode.distance;
    this.sinceLook = 99;
    this.focusY = 0;
    this.scale = 1; // bigger vehicles push the camera further back (data/vehicles.json → camera)
    this.zoom = 1;      // < 1 pulls the camera closer (aiming: data/camera.json → aim)
    this.shoulder = 0;  // metres the view shifts to the right (over-the-shoulder aiming)
    this.zoomTarget = 1;
    // Roadmap 2 S9: extra pull-back while flying high (the helicopters feature sets it, 1 = none).
    this.pull = 1;
    // Roadmap 2 S11: inside a building room { x0, z0, x1, z1, y0, y1, pad } — the camera stays inside
    // it (the city's 2D walls do not apply there). Set / cleared by the interiors feature.
    this.room = null;
    this.shoulderTarget = 0;
    // 2026-12-03 aiming: 'off' | 'hip' (gun drawn) | 'ads' (aiming); scope = zoom (×) while looking
    // through a scope (first-person from his eye), 0 = no scope. fov eases to fovTarget.
    this.aimLevel = 'off';
    this.scope = 0;
    this.baseFov = camera.fov;
    this.fovTarget = camera.fov;
    this.assistScale = 1;   // < 1 while the crosshair is over a target (phone aim assist slowdown)
    // Roadmap 2 S6: inside view while riding a bus / train. { x, y, z, heading } kept up to date
    // by the ride (src/entities/transit/rider.js); dragging turns the head (insideYaw/Pitch).
    this.inside = null;
    this.insideYaw = 0;
    this.insidePitch = 0;
    this.insideLimits = { yaw: 1.6, pitch: 0.6 };
    // ?debug=1&camdebug=1: closest mesh in front of the lens, every frame (src/entities/cameraDebug.js).
    this.dbg = CameraDebug.create(camera, world, config.get('graphics').nearFade?.hidden ?? 0.8);
    // Roadmap 4 M3: a cutscene director (src/features/missions/cutscene.js) — a function
    // (camera, dt) called AFTER the chase view has been worked out every frame, so it can blend
    // from / back to it or replace it. null = the normal chase camera.
    this.director = null;
  }

  /** Every frame: the chase view, then the cutscene director (if one is set) on top. */
  update(dt) {
    this.updateChase(dt);
    if (this.director) this.director(this.camera, dt);
  }

  /**
   * Shake the view (2026-12-01: hitting someone with a car). amount 0..1 adds "trauma"; the shake is
   * trauma² strong and dies away. Numbers: data/camera.json → shake.
   */
  shake(amount) {
    this.trauma = Math.min(1, (this.trauma || 0) + amount);
  }

  /** Debug only (?camdebug=1): closest mesh and frames with a prop right at the lens. */
  get stats() { return this.dbg?.stats || null; }

  /** Inside view on (eye object, kept up to date by the caller) or off (null). */
  setInside(eye, limits = null) {
    this.inside = eye;
    this.insideYaw = 0;
    this.insidePitch = 0.06;
    if (limits) this.insideLimits = limits;
    if (eye) this.yaw = eye.heading;
  }

  /**
   * Aiming view (the weapons feature calls this). level: 'off' | 'hip' (gun drawn: view a little to
   * the right) | 'ads' (aiming: closer, over the shoulder, a little zoomed). true = 'ads', false = 'off'.
   * scope: zoom × while looking through a scope (first-person from his eye), 0 = none.
   */
  setAim(level, scope = 0) {
    if (level === true) level = 'ads';
    if (!level) level = 'off';
    const a = this.cfg.aim || { zoom: 0.62, shoulder: 0.55 };
    const v = level === 'ads' ? a : level === 'hip' ? (a.hip || { zoom: 1, shoulder: 0 }) : { zoom: 1, shoulder: 0 };
    this.aimLevel = level;
    this.zoomTarget = v.zoom;
    this.shoulderTarget = v.shoulder;
    this.scope = level === 'ads' ? scope : 0;
    this.fovTarget = this.scope > 0 ? this.baseFov / this.scope : level === 'ads' ? this.baseFov * (a.fovScale ?? 1) : this.baseFov;
    if (level === 'off') this.pitch = Math.min(this.mode.pitchMax, Math.max(this.mode.pitchMin, this.pitch));
  }

  /** Pitch limits now: aiming / a scope let you look further up and down. */
  pitchLimits() {
    const a = this.cfg.aim;
    if (this.scope > 0 && a?.scope) return [a.scope.pitchMin, a.scope.pitchMax];
    if (this.aimLevel === 'ads' && a?.pitchMin != null) return [a.pitchMin, a.pitchMax];
    return [this.mode.pitchMin, this.mode.pitchMax];
  }

  setTarget(target, modeName = 'onFoot', snap = false, scale = 1) {
    this.target = target;
    this.scale = scale;
    this.mode = this.cfg[modeName] || this.cfg.onFoot;
    if (snap) {
      this.yaw = target.heading;
      this.pitch = this.mode.pitch;
      this.distance = this.mode.distance * scale;
      this.focusY = target.position.y;
    }
  }

  /** Rotate the view. dx > 0 turns right, dy > 0 looks down. Radians. */
  addLook(dx, dy) {
    if (dx === 0 && dy === 0) return;
    if (this.inside) {
      const L = this.insideLimits;
      this.insideYaw = Math.max(-L.yaw, Math.min(L.yaw, this.insideYaw - dx));
      this.insidePitch = Math.max(-L.pitch, Math.min(L.pitch, this.insidePitch + dy));
      return;
    }
    // Zoomed in = slower turning (so the crosshair moves the same on screen), plus the aim assist slowdown.
    const k = (this.camera.fov / this.baseFov) * this.assistScale;
    const [lo, hi] = this.pitchLimits();
    this.yaw = wrapAngle(this.yaw - dx * k);
    this.pitch = Math.min(hi, Math.max(lo, this.pitch + dy * k));
    this.sinceLook = 0;
  }

  /** Unit vectors on the ground: where "forward" and "right" are for the player's stick. */
  forward() { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; }
  right() { return { x: -Math.cos(this.yaw), z: Math.sin(this.yaw) }; }

  updateChase(dt) {
    if (this.inside) {
      // Inside view: from the eye, along the vehicle plus the dragged head turn.
      const e = this.inside;
      const yaw = e.heading + this.insideYaw, p = this.insidePitch;
      this.yaw = yaw;
      this.camera.position.set(e.x, e.y, e.z);
      this.camera.lookAt(e.x + Math.sin(yaw) * Math.cos(p) * 10, e.y - Math.sin(p) * 10, e.z + Math.cos(yaw) * Math.cos(p) * 10);
      return;
    }
    const t = this.target;
    if (!t) return;
    const m = this.mode;
    this.sinceLook += dt;
    this.updateFov(dt);
    if (this.scope > 0 && this.cfg.aim?.scope) { this.scopeView(t, dt); return; }

    // Swing back behind the target while it moves (not when it runs towards the camera).
    if (this.sinceLook > m.followDelay && t.speed > 0.5) {
      const diff = wrapAngle(t.heading - this.yaw);
      if (Math.abs(diff) < 2.5) this.yaw = wrapAngle(this.yaw + diff * Math.min(1, m.followSpeed * dt));
      this.pitch += (m.pitch - this.pitch) * Math.min(1, m.followSpeed * 0.5 * dt);
    }

    // Smooth the height so kerbs and jumps don't jolt the view.
    this.focusY += (t.position.y - this.focusY) * Math.min(1, m.positionSmooth * dt);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, 8 * dt);
    this.shoulder += (this.shoulderTarget - this.shoulder) * Math.min(1, 8 * dt);
    // Right of the view is (-fz, fx) rotated: right() = (-cos yaw, sin yaw).
    const tx = t.position.x - Math.cos(this.yaw) * this.shoulder, tz = t.position.z + Math.sin(this.yaw) * this.shoulder;
    const full = m.distance * this.scale * this.zoom * this.pull;
    const ty = this.focusY + m.targetHeight * this.scale;

    // Pull the camera in if a building is between it and the target.
    const flat = Math.cos(this.pitch) * full;
    // Roadmap 2 S9: the walls are 2D (no height), so high up (a helicopter, a helipad roof) they are
    // ignored — otherwise the tower under him would pull the camera onto his back.
    const R = this.room;
    const high = !R && t.position.y - this.world.heightAt(t.position.x, t.position.z) > (this.cfg.wallsBelow ?? 6);
    const free = R ? roomFree(R, tx, tz, -fx, -fz)
      : high ? flat + m.wallPadding : this.world.collision.raycast(tx, tz, -fx, -fz, flat + m.wallPadding, COLLIDE.CAMERA) - m.wallPadding;
    const wanted = Math.max(m.minDistance, Math.min(full, (free / Math.max(0.001, flat)) * full));
    if (wanted < this.distance) this.distance = wanted;                          // in: at once
    else this.distance += (wanted - this.distance) * Math.min(1, 4 * dt);        // out: gently

    const d = this.distance;
    const cx = tx - fx * Math.cos(this.pitch) * d;
    const cz = tz - fz * Math.cos(this.pitch) * d;
    let cy = Math.max((R ? R.y0 : this.world.heightAt(cx, cz)) + 0.35, ty + Math.sin(this.pitch) * d);
    if (R) cy = Math.min(cy, R.y1 - R.pad);
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(tx, ty, tz);
    // lookUp (radians; 2026-12-04 the Apache 'gunship' view): tilt the view up from the target by a
    // fixed angle, so the whole aircraft always sits in the lower part of the screen (whatever the
    // pitch) and the crosshair in the middle shows what is AHEAD of it instead of its cockpit.
    if (m.lookUp) this.camera.rotateX(m.lookUp);
    if (this.trauma > 0) this.applyShake(dt);
    this.dbg?.update();
  }

  /** Ease the field of view towards fovTarget (aiming / scope zoom). */
  updateFov(dt) {
    const c = this.camera;
    if (Math.abs(c.fov - this.fovTarget) < 0.01) return;
    c.fov += (this.fovTarget - c.fov) * Math.min(1, (this.cfg.aim?.fovSpeed ?? 12) * dt);
    if (Math.abs(c.fov - this.fovTarget) < 0.05) c.fov = this.fovTarget;
    c.updateProjectionMatrix();
  }

  /** Looking through a scope: from his eye, along yaw / pitch (pitch > 0 looks down). */
  scopeView(t, dt) {
    const S = this.cfg.aim.scope;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const x = t.position.x + fx * S.eyeAhead, z = t.position.z + fz * S.eyeAhead, y = t.position.y + S.eyeHeight;
    this.focusY = t.position.y;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(x + fx * cp * 10, y - sp * 10, z + fz * cp * 10);
    if (this.trauma > 0) this.applyShake(dt);
  }

  /** Smooth shake on top of the chase view (offset + a little roll), fading with the trauma. */
  applyShake(dt) {
    const S = this.cfg.shake;
    this.shakeT = (this.shakeT || 0) + dt * S.frequency;
    const k = this.trauma * this.trauma, t = this.shakeT;
    const n = (a, b) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.3) * 0.4;   // cheap smooth noise -1..1
    this.camera.position.x += n(1.0, 2.3) * S.offset * k;
    this.camera.position.y += n(1.7, 3.1) * S.offset * k * 0.6;
    this.camera.position.z += n(1.3, 2.9) * S.offset * k;
    this.camera.rotateZ(n(0.9, 2.1) * S.roll * k);
    this.trauma = Math.max(0, this.trauma - S.decay * dt);
  }
}
