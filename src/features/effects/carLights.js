// G4 effect: vehicle headlights and tail lights after dark and in the rain (Medium/High).
// For the nearest driven vehicles (data/quality.json → carLights = metres) every frame:
//   flares  glowing lamp spots (one InstancedMesh of camera-facing squares, bright enough to
//           bloom). Head flares fade when seen from behind; braking makes tail lights brighter.
//   beams   a soft light beam on the road in front (one InstancedMesh, additive)
//   pools   a small red glow on the road behind (one InstancedMesh, additive)
//   spot    REAL spot light(s) on the player's own vehicle (data/quality.json → carSpotLights)
// Parked cars, wrecks and burning cars have no lights. Lamp layout per vehicle style:
// data/effects.json → carLights.styles. this.sources lists the lit lamps for the wet-road
// reflections (reflections.js).

import * as THREE from 'three';
import { effectTextures } from './textures.js';

const flareVertex = /* glsl */`
  uniform float uFar;
  varying vec2 vUv; varying vec3 vColor; varying float vFade;
  void main() {
    vUv = uv;
    vColor = instanceColor;
    float size = length(instanceMatrix[0].xyz);
    vec4 mv = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
    mv.xyz += normalize(-mv.xyz) * 0.35;              // a little towards the camera: not hidden in the body
    mv.xy += position.xy * size;
    vFade = 1.0 - smoothstep(uFar * 0.65, uFar, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const flareFragment = /* glsl */`
  varying vec2 vUv; varying vec3 vColor; varying float vFade;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float a = exp(-r * r * 6.0) + exp(-r * r * 40.0) * 1.5;
    if (a * vFade < 0.003) discard;
    gl_FragColor = vec4(vColor * a * vFade, 1.0);
  }`;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A flat additive ground decal mesh (beams / pools). */
function groundMesh(name, map, count) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  mat.name = name;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = name;
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.userData.noCastShadow = true;
  mesh.setColorAt(0, _c.set(0, 0, 0));
  return mesh;
}

export class CarLights {
  /**
   * @param {object} cfg     data/effects.json → carLights
   * @param {object} quality data/quality.json level (carLights = metres, carSpotLights)
   */
  constructor(game, cfg, quality) {
    this.game = game;
    this.cfg = cfg;
    this.range = quality.carLights;
    this.max = cfg.max;
    this.level = 0;
    this.sources = [];      // [{x, y, z, h, color: THREE.Color, w}] lit lamps for reflections.js
    this.lit = 0;
    const tex = effectTextures();
    this.headColor = new THREE.Color(cfg.headColor);
    this.tailColor = new THREE.Color(cfg.tailColor);
    this.beamColor = new THREE.Color(cfg.beamColor);

    const flareGeo = new THREE.PlaneGeometry(1, 1);
    this.flareMat = new THREE.ShaderMaterial({
      vertexShader: flareVertex, fragmentShader: flareFragment, uniforms: { uFar: { value: this.range } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.flareMat.name = 'car-flares';
    this.flares = new THREE.InstancedMesh(flareGeo, this.flareMat, this.max * 4);
    this.flares.name = 'car-flares';
    this.flares.count = 0;
    this.flares.frustumCulled = false;
    this.flares.userData.noCastShadow = true;
    this.flares.setColorAt(0, _c.set(0, 0, 0));
    this.beams = groundMesh('car-beams', tex.beam, this.max);
    this.pools = groundMesh('car-tail-pools', tex.pool, this.max);
    game.scene.add(this.flares, this.beams, this.pools);

    // Real spot lights on the player's vehicle (exist always on this quality: shaders compile once).
    this.spots = [];
    const S = cfg.spot;
    for (let i = 0; i < (quality.carSpotLights | 0); i++) {
      const l = new THREE.SpotLight(S.color, 0, S.distance, S.angle, S.penumbra, S.decay);
      l.castShadow = false;
      l.name = `car-spot-${i}`;
      game.scene.add(l, l.target);
      this.spots.push(l);
    }
  }

  /** How strongly the lights are on now (0..1): after dark, or in rain. */
  levelFor(ctx) {
    const c = this.cfg;
    return Math.max(smooth(c.onAtDark * 0.5, c.onAtDark, ctx.dark), smooth(c.rainOn * 0.5, c.rainOn, ctx.rain));
  }

  update(dt, ctx) {
    const fleet = this.game.fleet;
    this.level = ctx.indoors ? 0 : this.levelFor(ctx);
    this.sources.length = 0;
    const off = !fleet || this.level < 0.01;
    for (const l of this.spots) l.intensity = 0;
    if (off) { this.flares.count = this.beams.count = this.pools.count = 0; this.lit = 0; return; }

    // Nearest driven vehicles first.
    const cam = this.game.camera.position;
    const R2 = this.range * this.range;
    const list = [];
    for (const v of fleet.vehicles) {
      if (!v.driver || v.state !== 'ok' || v.removed || !v.mesh.visible) continue;
      const d2 = (v.x - cam.x) ** 2 + (v.z - cam.z) ** 2;
      if (d2 < R2) list.push({ v, d2 });
    }
    list.sort((a, b) => a.d2 - b.d2);
    if (list.length > this.max) list.length = this.max;

    const c = this.cfg, k = this.level;
    let nf = 0, nb = 0, np = 0;
    const lamp = { x: 0, y: 0, z: 0 };
    for (const { v } of list) {
      const T = v.T;
      const st = c.styles[v.type] || c.styles[T.style] || c.styles.default;
      const [L, W, H] = T.size;
      const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
      const toCam = ((cam.x - v.x) * fx + (cam.z - v.z) * fz) / Math.max(1, Math.hypot(cam.x - v.x, cam.z - v.z));
      const front = 0.12 + 0.88 * smooth(-0.3, 0.5, toCam);   // head flares seen from the front
      const back = 0.25 + 0.75 * smooth(0.3, -0.5, toCam);    // tail flares seen from behind
      const braking = v.input.throttle < -0.1 && v.forwardSpeed > 0.5;
      const tail = (braking ? c.brakeBoost : 1) * k;
      const y = H * st.y;
      const half = Math.max(0, W / 2 - st.inset);
      for (const [n, z, color, flare, power, isHead] of [
        [st.heads, L / 2 + 0.02, this.headColor, c.headFlare, k * front, true],
        [st.tails, -L / 2 - 0.02, this.tailColor, c.tailFlare, tail * back, false],
      ]) {
        for (let i = 0; i < n; i++) {
          const x = n === 1 ? 0 : (i === 0 ? -half : half);
          v.localToWorld([x, y, z], lamp);
          _m.makeScale(flare, flare, flare).setPosition(lamp.x, lamp.y, lamp.z);
          this.flares.setMatrixAt(nf, _m);
          this.flares.setColorAt(nf, _c.copy(color).multiplyScalar(power * 3));
          nf++;
          this.sources.push({ x: lamp.x, y: lamp.y, z: lamp.z, h: Math.max(0.3, lamp.y - v.y), color, w: isHead ? 0.7 : 0.5, power: isHead ? k : tail * 0.7 });
        }
      }
      // Beam on the road in front (follows the heading; lies on the ground under the car).
      if (st.beam > 0 && st.heads > 0) {
        const len = st.beam;
        _p.set(v.x + fx * (L / 2 + len / 2), v.y + 0.05, v.z + fz * (L / 2 + len / 2));
        _q.setFromAxisAngle(_up, v.heading);
        _s.set(c.beamWidth * (st.heads === 1 ? 0.75 : 1), 1, len);
        this.beams.setMatrixAt(nb, _m.compose(_p, _q, _s));
        this.beams.setColorAt(nb, _c.copy(this.beamColor).multiplyScalar(c.beamStrength * k));
        nb++;
      }
      if (st.tails > 0) {
        _p.set(v.x - fx * (L / 2 + c.tailPool * 0.3), v.y + 0.05, v.z - fz * (L / 2 + c.tailPool * 0.3));
        _q.setFromAxisAngle(_up, v.heading);
        _s.set(c.tailPool * Math.max(0.6, W / 1.8), 1, c.tailPool);
        this.pools.setMatrixAt(np, _m.compose(_p, _q, _s));
        this.pools.setColorAt(np, _c.copy(this.tailColor).multiplyScalar(c.tailPoolStrength * tail));
        np++;
      }
      // The player's own vehicle: real spot light(s) along the beam.
      if (v.driver === 'player' && this.spots.length && st.heads > 0) {
        const l = this.spots[0];
        v.localToWorld([0, y + 0.2, L / 2], lamp);
        l.position.set(lamp.x, lamp.y, lamp.z);
        l.target.position.set(lamp.x + fx * 12, v.y, lamp.z + fz * 12);
        l.target.updateMatrixWorld();
        l.intensity = c.spot.intensity * k;
      }
    }
    for (const m of [this.flares, this.beams, this.pools]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.flares.count = nf; this.beams.count = nb; this.pools.count = np;
    this.lit = list.length;
  }

  report() {
    return { level: this.level, vehicles: this.lit, flares: this.flares.count, beams: this.beams.count, spots: this.spots.length };
  }

  dispose() {
    for (const m of [this.flares, this.beams, this.pools]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    for (const l of this.spots) { l.removeFromParent(); l.target.removeFromParent(); l.dispose?.(); }
    this.spots = [];
  }
}
