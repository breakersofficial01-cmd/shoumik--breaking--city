// G4 effect: rain splashes on the ground around the camera (Medium/High, only while it rains).
// One InstancedMesh of flat squares; the shader draws a ring that grows and fades over `life`
// seconds (each splash has its own start time, aPhase). When a splash's life starts again, the
// CPU moves it to a new random spot near the camera on the ground (world.heightAt); spots on
// water (the water has its own rain ripples) or inside buildings are skipped.
// Count: data/quality.json → rainSplashes. Look: data/effects.json → splashes.

import * as THREE from 'three';

const vertexShader = /* glsl */`
  attribute float aPhase;
  uniform float uTime; uniform float uLife;
  varying vec2 vUv; varying float vT;
  void main() {
    vUv = uv;
    vT = fract((uTime + aPhase) / uLife);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }`;

const fragmentShader = /* glsl */`
  uniform vec3 uColor; uniform float uOpacity;
  varying vec2 vUv; varying float vT;
  void main() {
    float r = length(vUv - 0.5) * 2.0;              // 0 centre .. 1 edge
    float ring = 1.0 - smoothstep(0.0, 0.12, abs(r - vT * 0.95));
    float drop = (1.0 - smoothstep(0.0, 0.25, r)) * (1.0 - smoothstep(0.0, 0.25, vT)); // first hit
    float a = (ring * (1.0 - vT) + drop) * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }`;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export class Splashes {
  /** @param {object} cfg data/effects.json → splashes  @param {number} count data/quality.json → rainSplashes */
  constructor(game, cfg, count) {
    this.game = game;
    this.cfg = cfg;
    this.count = count;
    this.time = 0;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) phase[i] = Math.random() * cfg.life;
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    this.phase = phase;
    this.cycle = new Int32Array(count).fill(-1);
    this.uniforms = {
      uTime: { value: 0 }, uLife: { value: cfg.life },
      uColor: { value: new THREE.Color(cfg.color) }, uOpacity: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: this.uniforms, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    mat.name = 'rain-splashes';
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.name = 'rain-splashes';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noCastShadow = true;
    this.base = new THREE.Color(cfg.color);
    game.scene.add(this.mesh);
  }

  /** Move splash i to a fresh spot near (cx, cz), or hide it (scale 0) if that spot is not open ground. */
  respawn(i, cx, cz) {
    const w = this.game.world;
    const R = this.cfg.radius;
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R;
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    let size = this.cfg.size * (0.7 + Math.random() * 0.6);
    if (w.waterAt?.(x, z) || w.collision?.isBlocked(x, z, 0.05)) size = 0;
    _p.set(x, w.heightAt(x, z) + 0.03, z);
    _s.set(size, 1, size);
    this.mesh.setMatrixAt(i, _m.compose(_p, _q.identity(), _s));
  }

  update(dt, ctx) {
    const on = ctx.rain > 0.02 && !ctx.indoors;
    this.mesh.visible = on;
    if (!on) return;
    this.time += dt;
    const u = this.uniforms;
    u.uTime.value = this.time;
    // Darker at night (nothing lights the rings), stronger in heavy rain.
    u.uOpacity.value = this.cfg.opacity * Math.min(1, ctx.rain * 1.3);
    u.uColor.value.copy(this.base).multiplyScalar(1 - ctx.dark * 0.65);
    const cam = this.game.camera.position;
    const life = this.cfg.life;
    let moved = false;
    for (let i = 0; i < this.count; i++) {
      const c = Math.floor((this.time + this.phase[i]) / life);
      if (c === this.cycle[i]) continue;
      this.cycle[i] = c;
      this.respawn(i, cam.x, cam.z);
      moved = true;
    }
    if (moved) this.mesh.instanceMatrix.needsUpdate = true;
  }

  report() {
    return { visible: this.mesh.visible, count: this.count };
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
