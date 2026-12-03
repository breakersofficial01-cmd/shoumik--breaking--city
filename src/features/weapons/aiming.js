// Aiming (2026-12-03): crosshair aiming like mobile shooters. Used only by ./index.js.
//
// What the player sees and does:
//   • A gun in hand (on foot) → crosshair in the middle of the screen, the view moves a little to
//     the right of Shoumik ('hip'). Bullets go where the crosshair points: people, police, the
//     helicopter, vehicles, walls, the ground — anything (Gunner.trace in ./firing.js).
//   • Aim (desktop: hold right mouse; phones: tap নিশানা, tap again to stop) → closer over-the-
//     shoulder view, a little zoom, tighter spread, less recoil ('ads').
//   • A gun with a scope (data/weapons.json → scope, e.g. sniper) → aiming looks through the scope:
//     first-person from his eye, black ring, zoom steps (জুম button / mouse wheel / Z).
//   • The crosshair opens up while running and shooting (spread) and turns red over an enemy.
//   • Phones: light aim assist — a target close to the crosshair and in clear view gets hit, and the
//     look speed slows down a little while the crosshair is on it.
// data/weapons.json → aim has every number ("touchMode": "lockOn" brings back the old phone lock-on).

import * as THREE from 'three';

const DEG = Math.PI / 180;
const _dir = new THREE.Vector3();
const _near = [];

export class Aiming {
  constructor(game, cfg, gunner) {
    this.game = game;
    this.cfg = cfg;           // data/weapons.json
    this.gunner = gunner;
    this.ads = false;         // aiming right now
    this.zoomIdx = 0;         // which scope.zoom step
    this.bloom = 0;           // extra spread from shooting (degrees)
    this.assist = null;       // { target, x, y, z } the phone aim assist would hit
    this.hover = null;        // what the crosshair points at (Gunner.trace result + point)
  }

  get A() { return this.cfg.aim; }

  /** Phones aim with the crosshair (new) or the old lock-on (data: aim.touchMode). */
  get lockOn() { return this.game.input.usingTouch && this.A.touchMode === 'lockOn'; }

  /** Zoom × of the scope now (0 = not looking through a scope). */
  scopeZoom(w) {
    const z = this.ads && w?.scope?.zoom;
    return z && z.length ? z[Math.min(this.zoomIdx, z.length - 1)] : 0;
  }

  /** Stop aiming (weapon switch, vehicle, death…). */
  reset() {
    this.ads = false;
    this.zoomIdx = 0;
    this.bloom = 0;
    this.assist = this.hover = null;
    this.game.cameraRig.assistScale = 1;
  }

  /**
   * Every frame. gunReady = on foot with a gun in hand. Sets the camera view and works out what
   * the crosshair points at (for its colour and for the next shot). Returns true while aiming.
   */
  update(dt, w, gunReady) {
    const input = this.game.input;
    const rig = this.game.cameraRig;
    const S = this.A.spread;
    this.bloom = Math.max(0, this.bloom - S.recover * dt);
    if (!gunReady) {
      if (this.ads || rig.aimLevel !== 'off') { this.reset(); rig.setAim('off'); }
      return false;
    }
    // Desktop: hold the right mouse button. Phones: the নিশানা button switches aiming on / off.
    if (input.usingTouch) { if (input.pressed.aim) this.ads = !this.ads; }
    else this.ads = !!input.held.aim;
    if (this.ads && input.pressed.zoom && w.scope?.zoom?.length) this.zoomIdx = (this.zoomIdx + 1) % w.scope.zoom.length;
    if (!this.ads) this.zoomIdx = 0;
    rig.setAim(this.ads ? 'ads' : this.lockOn ? 'off' : 'hip', this.scopeZoom(w));
    if (this.lockOn) { this.assist = this.hover = null; return this.ads; }
    this.look(w);
    return this.ads;
  }

  /** What the crosshair points at now, plus the phone aim assist target. */
  look(w) {
    const game = this.game;
    const cam = game.camera, p = game.player.position;
    const fwd = cam.getWorldDirection(_dir);
    // Things between the camera and Shoumik (and Shoumik himself) don't count.
    const skip = Math.hypot(cam.position.x - p.x, cam.position.z - p.z) + 0.6;
    const range = w.range + skip;
    const hit = this.gunner.trace(cam.position.x, cam.position.y, cam.position.z, fwd.x, fwd.y, fwd.z, range, skip);
    this.hover = {
      ...hit,
      x: cam.position.x + fwd.x * hit.dist, y: cam.position.y + fwd.y * hit.dist, z: cam.position.z + fwd.z * hit.dist,
    };
    this.assist = null;
    game.cameraRig.assistScale = 1;
    if (!game.input.usingTouch) return;
    // Phone aim assist: the target nearest the crosshair inside a small cone, if nothing is in the way.
    const As = this.A.assist;
    const zoom = this.scopeZoom(w);
    const deg = zoom ? As.scopeDegrees / zoom : this.ads ? As.adsDegrees : As.hipDegrees;
    const list = game.targets.nearRay(cam.position.x, cam.position.y, cam.position.z, fwd.x, fwd.y, fwd.z, deg * DEG, range, (t) => !t.isPlayer && !t.friendly, 0.62, _near);
    for (let i = 0; i < Math.min(3, list.length); i++) {
      const c = list[i];
      const dx = c.x - cam.position.x, dy = c.y - cam.position.y, dz = c.z - cam.position.z;
      const d = Math.hypot(dx, dy, dz);
      const los = this.gunner.trace(cam.position.x, cam.position.y, cam.position.z, dx / d, dy / d, dz / d, d + 1, skip);
      if (los.kind === 'target' && los.target === c.target) {
        this.assist = c;
        game.cameraRig.assistScale = As.slowdown;
        return;
      }
    }
  }

  /** True when the crosshair is on someone to shoot (red crosshair). */
  get onEnemy() {
    if (this.assist) return true;
    const t = this.hover?.kind === 'target' ? this.hover.target : null;
    return !!t && !t.friendly;
  }

  /** The point the next bullet goes to: { x, y, z, target } (target = aim assist, or null). */
  point() {
    if (this.assist) return { x: this.assist.x, y: this.assist.y, z: this.assist.z, target: this.assist.target };
    if (this.hover) return { x: this.hover.x, y: this.hover.y, z: this.hover.z, target: null };
    return null;
  }

  /** Spread of the next shot in degrees (aiming, scope, running and recent shots). */
  spread(w) {
    const S = this.A.spread;
    const base = w.spreadDegrees || 0;
    const share = this.scopeZoom(w) ? S.scope : this.ads ? S.ads : S.hip;
    const run = Math.min(1, (this.game.player.speed || 0) / 6) * S.moving;
    return base * (share + run) + this.bloom;
  }

  /** After a shot: recoil kicks the view up (and a little sideways) and the spread opens up. */
  kick(w) {
    const S = this.A.spread;
    const base = w.spreadDegrees || 0;
    this.bloom = Math.min(base * S.maxBloom, this.bloom + base * S.perShot);
    const r = (w.recoil || 0) * DEG * (this.ads ? this.A.recoilAds : 1);
    if (r > 0) this.game.cameraRig.addLook((Math.random() - 0.5) * r * 0.5, -r);
  }
}
