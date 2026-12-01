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
    // Aim mode (2026-12-01): field-of-view zoom (scopes) and slower look for fine aiming.
    this.baseFov = camera.fov;
    this.fovScale = 1;
    this.fovTarget = 1;
    this.lookScale = 1;
    // Roadmap 2 S9: extra pull-back while flying high (the helicopters feature sets it, 1 = none).
    this.pull = 1;
    this.shoulderTarget = 0;
    // Roadmap 2 S6: inside view while riding a bus / train. { x, y, z, heading } kept up to date
    // by the ride (src/entities/transit/rider.js); dragging turns the head (insideYaw/Pitch).
    this.inside = null;
    this.insideYaw = 0;
    this.insidePitch = 0;
    this.insideLimits = { yaw: 1.6, pitch: 0.6 };
    // ?debug=1&camdebug=1: closest mesh in front of the lens, every frame (src/entities/cameraDebug.js).
    this.dbg = CameraDebug.create(camera, world, config.get('graphics').nearFade?.hidden ?? 0.8);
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
   * Over-the-shoulder aiming view on/off (the weapons feature calls this).
   * fov = share of the normal field of view while aiming (scopes: < 1 zooms in); look = share of
   * the normal look speed (slower = finer aim). Both 1 when off.
   */
  setAim(on, { fov = 1, look = 1 } = {}) {
    const a = this.cfg.aim || { zoom: 0.62, shoulder: 0.55 };
    this.zoomTarget = on ? a.zoom : 1;
    this.shoulderTarget = on ? a.shoulder : 0;
    this.fovTarget = on ? fov : 1;
    this.lookScale = on ? look : 1;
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
    dx *= this.lookScale;
    dy *= this.lookScale;
    this.yaw = wrapAngle(this.yaw - dx);
    this.pitch = Math.min(this.mode.pitchMax, Math.max(this.mode.pitchMin, this.pitch + dy));
    this.sinceLook = 0;
  }

  /** Unit vectors on the ground: where "forward" and "right" are for the player's stick. */
  forward() { return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }; }
  right() { return { x: -Math.cos(this.yaw), z: Math.sin(this.yaw) }; }

  update(dt) {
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
    if (Math.abs(this.fovTarget - this.fovScale) > 1e-3) {
      this.fovScale += (this.fovTarget - this.fovScale) * Math.min(1, 10 * dt);
      if (Math.abs(this.fovTarget - this.fovScale) <= 1e-3) this.fovScale = this.fovTarget;
      this.camera.fov = this.baseFov * this.fovScale;
      this.camera.updateProjectionMatrix();
    }
    // Right of the view is (-fz, fx) rotated: right() = (-cos yaw, sin yaw).
    const tx = t.position.x - Math.cos(this.yaw) * this.shoulder, tz = t.position.z + Math.sin(this.yaw) * this.shoulder;
    const full = m.distance * this.scale * this.zoom * this.pull;
    const ty = this.focusY + m.targetHeight * this.scale;

    // Pull the camera in if a building is between it and the target.
    const flat = Math.cos(this.pitch) * full;
    // Roadmap 2 S9: the walls are 2D (no height), so high up (a helicopter, a helipad roof) they are
    // ignored — otherwise the tower under him would pull the camera onto his back.
    const high = t.position.y - this.world.heightAt(t.position.x, t.position.z) > (this.cfg.wallsBelow ?? 6);
    const free = high ? flat + m.wallPadding : this.world.collision.raycast(tx, tz, -fx, -fz, flat + m.wallPadding, COLLIDE.CAMERA) - m.wallPadding;
    const wanted = Math.max(m.minDistance, Math.min(full, (free / Math.max(0.001, flat)) * full));
    if (wanted < this.distance) this.distance = wanted;                          // in: at once
    else this.distance += (wanted - this.distance) * Math.min(1, 4 * dt);        // out: gently

    const d = this.distance;
    const cx = tx - fx * Math.cos(this.pitch) * d;
    const cz = tz - fz * Math.cos(this.pitch) * d;
    const cy = Math.max(this.world.heightAt(cx, cz) + 0.35, ty + Math.sin(this.pitch) * d);
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(tx, ty, tz);
    if (this.trauma > 0) this.applyShake(dt);
    this.dbg?.update();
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
