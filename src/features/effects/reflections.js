// G4 effect: neon signs, street lamps and car lights reflected on wet roads and puddles
// (Medium/High). Like a real wet street at night, every light near the camera leaves a long
// soft streak on the ground that starts under the light and points at the camera.
//   - one InstancedMesh of flat squares with the `streak` picture (additive, fogged)
//   - every refreshSeconds the nearest lights within `radius` are chosen: street lamp bulbs
//     (world.street.heads), shop signs of the visible chunks (chunk node userData.signSpots,
//     recorded by world/signboards.js) and the lit car lamps (carLights.sources)
//   - every frame each streak is turned towards the camera
// Brightness = wetness (game.weather.wet) x darkness (night, or heavy rain). Count per quality:
// data/quality.json → wetReflections. Look: data/effects.json → reflections.

import * as THREE from 'three';
import { effectTextures } from './textures.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Reflections {
  /** @param {object} cfg data/effects.json → reflections  @param {number} count data/quality.json → wetReflections */
  constructor(game, cfg, count, carLights) {
    this.game = game;
    this.cfg = cfg;
    this.max = count;
    this.carLights = carLights;
    this.timer = 0;
    this.chosen = [];             // [{x, z, foot, h, color, w, power}] world sources
    this.lampColor = new THREE.Color(cfg.lampColor);
    this.strength = 0;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: effectTextures().streak, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    mat.name = 'wet-reflections';
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.name = 'wet-reflections';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.userData.noCastShadow = true;
    this.mesh.setColorAt(0, _c.set(0, 0, 0));
    game.scene.add(this.mesh);
  }

  /** Ground height under a light (null on water: the water has its own reflections). */
  footAt(x, z) {
    const w = this.game.world;
    if (w.waterAt?.(x, z)) return null;
    return w.heightAt(x, z);
  }

  /** Choose the nearest lights around (cx, cz). Cars are added every frame in update(). */
  choose(cx, cz) {
    const R = this.cfg.radius, R2 = R * R;
    const cands = [];
    // Street lamp bulbs.
    const h = this.game.world.street?.heads;
    if (h) {
      for (let i = 0; i < h.length; i += 3) {
        const d2 = (h[i] - cx) ** 2 + (h[i + 2] - cz) ** 2;
        if (d2 < R2) cands.push({ d2, x: h[i], y: h[i + 1], z: h[i + 2], color: this.lampColor, w: this.cfg.width, power: 1, lamp: true });
      }
    }
    // Shop signs in the visible chunks near the camera.
    for (const c of this.game.world.chunks?.chunks || []) {
      const spots = c.node?.visible && c.node.userData.signSpots;
      if (!spots) continue;
      for (const s of spots) {
        const fx = s.x + s.nx * 0.8, fz = s.z + s.nz * 0.8; // on the pavement in front of the board
        const d2 = (fx - cx) ** 2 + (fz - cz) ** 2;
        if (d2 >= R2) continue;
        s._color ||= new THREE.Color().copy(WHITE).lerp(new THREE.Color(s.color), this.cfg.signShare);
        cands.push({ d2, x: fx, y: s.y, z: fz, color: s._color, w: Math.min(3, Math.max(0.8, s.w * 0.6)), power: this.cfg.signStrength, sign: true });
      }
    }
    cands.sort((a, b) => a.d2 - b.d2);
    this.chosen.length = 0;
    for (const s of cands) {
      if (this.chosen.length >= this.max) break;
      const foot = this.footAt(s.x, s.z);
      if (foot == null) continue;
      s.foot = foot;
      s.h = Math.max(0.5, s.y - foot);
      this.chosen.push(s);
    }
  }

  /** Lay one streak from (x, foot, z) towards the camera. Returns false if it does not fit. */
  place(i, s, cam, k) {
    const dx = cam.x - s.x, dz = cam.z - s.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.5) return false;
    const C = this.cfg;
    const len = Math.min(dist * 0.85, Math.max(C.length[0], Math.min(C.length[1], s.h * C.lengthPerMetre)));
    const ux = dx / dist, uz = dz / dist;
    const mx = s.x + ux * (len / 2 + 0.2), mz = s.z + uz * (len / 2 + 0.2);
    // Lie on the ground under the middle of the streak (usually the road, below the kerb).
    _p.set(mx, Math.min(s.foot, this.game.world.heightAt(mx, mz)) + 0.04, mz);
    _q.setFromAxisAngle(_up, Math.atan2(ux, uz));
    _s.set(s.w, 1, len);
    this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    const fade = 1 - smooth(this.cfg.radius * 0.6, this.cfg.radius, dist);
    this.mesh.setColorAt(i, _c.copy(s.color).multiplyScalar(k * s.power * fade));
    return true;
  }

  update(dt, ctx) {
    const C = this.cfg;
    const dark = Math.max(ctx.dark, ctx.rain * C.rainDark);
    const k = this.strength = ctx.indoors ? 0 : ctx.wet * smooth(C.darkFrom, 1, dark) * C.strength;
    if (k < 0.01) { this.mesh.count = 0; this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const cam = this.game.camera.position;
    this.timer -= dt;
    if (this.timer <= 0) { this.timer = C.refreshSeconds; this.choose(cam.x, cam.z); }
    let n = 0;
    // Car lamps first (they move; nearest few), then the chosen lamps and signs.
    const cars = this.carLights?.sources || [];
    const carMax = Math.min(cars.length, Math.floor(this.max / 3));
    for (let i = 0; i < carMax; i++) {
      const s = cars[i];
      s.foot = s.y - s.h;
      if (this.place(n, s, cam, k)) n++;
    }
    for (const s of this.chosen) {
      if (n >= this.max) break;
      if (this.place(n, s, cam, k)) n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  report() {
    return {
      visible: this.mesh.visible, streaks: this.mesh.count, strength: this.strength,
      lamps: this.chosen.filter((s) => s.lamp).length, signs: this.chosen.filter((s) => s.sign).length,
    };
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
