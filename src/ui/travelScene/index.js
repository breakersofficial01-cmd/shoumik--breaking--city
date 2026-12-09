// Roadmap 3 C2: the trip between two cities. Shown at boot instead of the loading screen when the
// save has a trip under way (save.data.travel, written by src/features/travel/). It keeps playing
// WHILE the next city loads and does not end before the city is ready (src/core/trip.js decides).
//
//   const trip = new TravelScene({ cfg: data/travel.json, mode, toName, carColor })
//   trip.progress(fraction, text)   while loading
//   trip.ready()                    the city is loaded: the trip may end (car: barrier opens)
//   await trip.arrived()            resolves when the trip is over AND the player tapped "continue"
//   trip.dispose()                  fade out + free the WebGL context
//
// Car trips start under a toll plaza with the barrier down; it lifts when the city is ready and
// the car drives on. The other modes travel at once (plane over clouds, helicopter over hills,
// train through fields and desert, ship on the sea). Texts: data/strings.json → travel.scene.*.
// Roadmap 3 C7: every trip shows one of data/travel.json → scene.variants (land + time of day),
// never the same as the trip before (./variants.js). `variant` forces one (?tripScene=<id>).

import * as THREE from 'three';
import { t } from '../i18n.js';
import { makeCraft } from './crafts.js';
import { Scenery } from './scenery.js';
import { pickVariant, sceneWithVariant } from './variants.js';

/** Vertical sky gradient as a background texture. */
function skyTexture([top, horizon]) {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top);
  g.addColorStop(1, horizon);
  x.fillStyle = g;
  x.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class TravelScene {
  constructor({ cfg, mode, toName, carColor = null, autoContinue = false, variant = null }) {
    this.autoContinue = autoContinue; // test tools (?autostart=1): no tap needed
    this.cfg = cfg;
    this.M = cfg.modes[mode] || cfg.modes.plane;
    this.mode = cfg.modes[mode] ? mode : 'plane';
    this.S = sceneWithVariant(cfg.scene, pickVariant(cfg.scene, this.mode, variant));
    this.variant = this.S.variant; // for tools: which scenery this trip shows
    this.toName = toName;
    this.t = 0;
    this.distance = 0;
    this.speed = this.mode === 'car' ? 0 : this.S.speeds[this.mode];
    this.isReady = false;
    this.readyAt = null;          // time the city became ready
    this.driveT = 0;              // car: seconds since the barrier opened
    this.done = false;

    this.root = document.createElement('div');
    this.root.id = 'travel-scene';
    this.root.innerHTML = `
      <canvas class="travel-canvas"></canvas>
      <div class="travel-hud">
        <div class="travel-to"></div>
        <div class="travel-status"></div>
        <div class="travel-bar"><i></i></div>
        <button type="button" class="travel-continue" hidden></button>
      </div>`;
    document.body.appendChild(this.root);
    this.canvas = this.root.querySelector('canvas');
    this.root.querySelector('.travel-to').textContent = t('travel.scene.to', { icon: this.M.icon, city: toName });
    this.status = this.root.querySelector('.travel-status');
    this.bar = this.root.querySelector('.travel-bar i');
    this.btn = this.root.querySelector('.travel-continue');

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.sky = skyTexture(this.S.sky);
    this.scene.background = this.sky;
    const far = this.mode === 'plane' ? 2600 : this.mode === 'heli' ? 1600 : 900;
    this.scene.fog = new THREE.Fog(this.S.fog, far * 0.35, far);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.5, far + 200);
    const [hSky, hGround, hStrength] = this.S.hemi || ['#cfe6ff', '#6b5a40', 1.6];
    this.scene.add(new THREE.HemisphereLight(hSky, hGround, hStrength));
    const sun = new THREE.DirectionalLight(this.S.sun, this.S.sunStrength ?? 2.2);
    sun.position.set(...(this.S.sunAt || [-300, 400, -200]));
    this.scene.add(sun);
    if (this.S.stars) this.stars = this.makeStars(this.S.stars, far);
    this.root.dataset.variant = this.variant || '';
    this.root.classList.toggle('night', !!this.S.night);

    this.land = new Scenery(this.scene, this.S, this.mode, (Math.random() * 1e6) | 0);
    this.craft = makeCraft(this.mode, this.S.crafts, carColor, this.S.night);
    this.scene.add(this.craft.group);
    if (this.mode === 'car') this.plaza = this.land.tollPlaza(-6, cfg.tollPlaza);

    this.resize = () => {
      const w = window.innerWidth, h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', this.resize);
    this.resize();
    this.status.textContent = t(this.mode === 'car' ? 'travel.scene.toll' : 'travel.scene.loading', { pct: 0 });
    this.last = performance.now();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }

  /** Night trips: one Points cloud on a dome around the camera (one draw call). */
  makeStars(count, far) {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, up = 0.08 + Math.random() * 0.9;
      const r = far * 0.9, c = Math.sqrt(1 - up * up);
      pos.set([Math.cos(a) * c * r, up * r, Math.sin(a) * c * r], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
    this.scene.add(pts);
    return pts;
  }

  progress(fraction, text = null) {
    const pct = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
    this.bar.style.width = `${pct}%`;
    if (!this.isReady) this.status.textContent = text || t(this.mode === 'car' ? 'travel.scene.toll' : 'travel.scene.loading', { pct });
  }

  /** The next city is loaded. */
  ready() {
    if (this.isReady) return;
    this.isReady = true;
    this.readyAt = this.t;
    this.bar.style.width = '100%';
    this.status.textContent = t('travel.scene.almost', { city: this.toName });
  }

  /** True once the trip may end: city ready + the minimum trip time. */
  canEnd() {
    if (!this.isReady) return false;
    if (this.mode === 'car') return this.driveT >= this.M.minSeconds;
    return this.t >= this.M.minSeconds;
  }

  /** Resolves after the trip ended and the player tapped "continue" (a tap is needed for fullscreen). */
  arrived() {
    return new Promise((resolve) => { this.onArrive = resolve; });
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.status.textContent = t('travel.scene.arrived', { city: this.toName });
    this.btn.textContent = t('travel.scene.tap');
    this.btn.hidden = false;
    this.btn.addEventListener('click', () => this.onArrive?.(), { once: true });
    if (this.autoContinue) setTimeout(() => this.onArrive?.(), 0);
  }

  frame(now) {
    if (this.disposed) return;
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    const cruise = this.S.speeds[this.mode];
    if (this.mode === 'car') {
      // Wait at the toll plaza (barrier down) until the city is ready, then lift it and drive.
      const open = this.isReady && this.t >= this.M.tollWaitSeconds;
      if (open) {
        this.driveT += dt;
        this.plaza.lift(this.driveT / 1.2);
        if (this.driveT > 1.2) this.speed = Math.min(cruise, this.speed + dt * 6);
      }
    }
    this.distance += this.speed * dt;
    this.land.update(this.distance, this.t);
    const h = this.S.heights[this.mode];
    const g = this.craft.group;
    g.position.set(this.mode === 'car' ? 3 : 0, h, -this.distance);
    this.craft.update(dt, this.t, this.speed);
    this.placeCamera(g.position);
    if (this.stars) this.stars.position.copy(this.camera.position);
    if (!this.done && this.canEnd()) this.finish();
    this.renderer.render(this.scene, this.camera);
  }

  placeCamera(p) {
    const c = this.camera, t = this.t;
    const look = new THREE.Vector3(p.x, p.y, p.z - 30);
    if (this.mode === 'plane') {
      c.position.set(p.x + 22 + Math.sin(t * 0.2) * 6, p.y + 9, p.z + 48);
      look.set(p.x, p.y, p.z - 20);
    } else if (this.mode === 'heli') {
      c.position.set(p.x + 10, p.y + 6, p.z + 22);
    } else if (this.mode === 'train') {
      // Beside the train, a little ahead of the engine.
      c.position.set(p.x + 16, 6, p.z - 6 + Math.sin(t * 0.15) * 8);
      look.set(p.x, 2.5, p.z + 30);
    } else if (this.mode === 'ship') {
      c.position.set(p.x + 26, 16, p.z + 50);
      look.set(p.x, 3, p.z - 10);
    } else {
      c.position.set(p.x + 2.5, 3.6, p.z + 9);
      look.set(p.x, 1.2, p.z - 12);
    }
    c.lookAt(look);
  }

  dispose(fadeSeconds = 0.6) {
    this.root.style.transition = `opacity ${fadeSeconds}s ease-in-out`;
    this.root.style.opacity = '0';
    setTimeout(() => {
      this.disposed = true;
      window.removeEventListener('resize', this.resize);
      this.land.dispose();
      this.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.geometry.dispose(); o.material.dispose?.(); } });
      this.sky.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss?.();
      this.root.remove();
    }, fadeSeconds * 1000);
  }
}
