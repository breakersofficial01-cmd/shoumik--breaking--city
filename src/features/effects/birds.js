// G4 effect: flocks of birds circling over the city by day (Medium/High).
// One InstancedMesh for every bird (a tiny body + two wings, 3 triangles). The wings flap in
// the vertex shader (attribute aWing = 1 at the wing tips, instance attribute aPhase); some of
// the time a bird glides with still wings. Each flock circles a point near Shoumik at its own
// height and speed; a flock that ends up far away moves to a new point behind the camera.
// They leave at night and in the rain. Flocks per quality: data/quality.json → birds.
// Look: data/effects.json → birds.

import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const rand = ([a, b]) => a + Math.random() * (b - a);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Body + 2 wings, nose along +z, wing span 1 (scaled by data/effects.json → birds.size). */
function birdGeometry() {
  const P = [
    0, 0, 0.28, -0.05, 0, -0.22, 0.05, 0, -0.22,      // body
    0, 0, 0.1, -0.5, 0, -0.06, 0, 0, -0.12,            // left wing (tip = vertex 4)
    0, 0, 0.1, 0, 0, -0.12, 0.5, 0, -0.06,             // right wing (tip = vertex 8)
  ];
  const wing = [0, 0, 0, 0, 1, 0, 0, 0, 1];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  geo.computeVertexNormals();
  return geo;
}

export class Birds {
  /** @param {object} cfg data/effects.json → birds  @param {number} flocks data/quality.json → birds */
  constructor(game, cfg, flocks) {
    this.game = game;
    this.cfg = cfg;
    this.time = 0;
    this.flocks = [];
    let total = 0;
    for (let f = 0; f < flocks; f++) {
      const n = Math.round(rand(cfg.perFlock));
      const birds = [];
      for (let i = 0; i < n; i++) birds.push({ dr: rand([-6, 6]), dy: rand([-3, 3]), da: rand([-0.35, 0.35]), bob: Math.random() * 6.28, index: total++ });
      this.flocks.push({ birds, cx: 0, cz: 0, y: 0, r: 0, speed: 0, dir: 1, angle: 0, placed: false });
    }
    const geo = birdGeometry();
    const phase = new Float32Array(total);
    for (let i = 0; i < total; i++) phase[i] = Math.random() * 100;
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    const mat = new THREE.MeshBasicMaterial({ color: cfg.color, side: THREE.DoubleSide, fog: true });
    mat.name = 'birds';
    this.uTime = { value: 0 };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `attribute float aWing; attribute float aPhase; uniform float uTime;
          void main() {`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float glide = step(${cfg.glide.toFixed(3)}, 0.5 + 0.5 * sin(uTime * 0.35 + aPhase));
          transformed.y += aWing * sin(uTime * ${(cfg.flap * Math.PI * 2).toFixed(3)} + aPhase) * 0.32 * glide + aWing * 0.06;`);
    };
    mat.customProgramCacheKey = () => 'birds';
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, total));
    this.mesh.name = 'birds';
    this.mesh.count = total;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noCastShadow = true;
    this.total = total;
    game.scene.add(this.mesh);
  }

  /** Put a flock's circle somewhere near (px, pz), behind the camera if `hidden`. */
  place(f, px, pz, hidden) {
    const C = this.cfg;
    const cam = this.game.camera;
    let a = Math.random() * Math.PI * 2;
    if (hidden) {
      const look = Math.atan2(cam.matrixWorld.elements[8], cam.matrixWorld.elements[10]); // camera back (+z) direction
      a = look + rand([-1.2, 1.2]);
    }
    const d = rand(C.distance);
    f.cx = px + Math.sin(a) * d;
    f.cz = pz + Math.cos(a) * d;
    f.y = rand(C.height);
    f.r = rand(C.radius);
    f.speed = rand(C.speed);
    f.dir = Math.random() < 0.5 ? -1 : 1;
    f.angle = Math.random() * Math.PI * 2;
    f.placed = true;
  }

  /** How many birds fly now (0..1): by day only, none in the rain. */
  presence(ctx) {
    const C = this.cfg, h = ctx.hour;
    const day = smooth(C.fromHour, C.fromHour + 0.6, h) * (1 - smooth(C.toHour - 0.6, C.toHour, h));
    return ctx.indoors ? 0 : day * (1 - smooth(0.15, 0.4, ctx.rain));
  }

  update(dt, ctx) {
    const k = this.presence(ctx);
    const want = Math.round(this.total * k);
    this.mesh.visible = want > 0;
    if (!want) { for (const f of this.flocks) f.placed = false; return; } // next time: new spots
    this.time += dt;
    this.uTime.value = this.time;
    const p = this.game.player?.position || this.game.camera.position;
    const ground = this.game.world.heightAt(p.x, p.z);
    const maxD2 = this.cfg.maxDistance ** 2;
    for (const f of this.flocks) {
      if (!f.placed) this.place(f, p.x, p.z, false);
      else if ((f.cx - p.x) ** 2 + (f.cz - p.z) ** 2 > maxD2) this.place(f, p.x, p.z, true);
      f.angle += f.dir * f.speed / f.r * dt;
      for (const b of f.birds) {
        const a = f.angle + b.da, r = f.r + b.dr;
        _p.set(f.cx + Math.cos(a) * r, ground + f.y + b.dy + Math.sin(this.time * 0.8 + b.bob) * 0.8, f.cz + Math.sin(a) * r);
        // Fly along the circle (tangent), banked a little towards the centre.
        const tx = -Math.sin(a) * f.dir, tz = Math.cos(a) * f.dir;
        _e.set(0, Math.atan2(tx, tz), -0.35 * f.dir);
        _q.setFromEuler(_e);
        const s = b.index < want ? this.cfg.size : 0; // fewer birds at dawn / dusk
        _s.set(s, s, s);
        this.mesh.setMatrixAt(b.index, _m.compose(_p, _q, _s));
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  report() {
    return { visible: this.mesh.visible, birds: this.total, flocks: this.flocks.length };
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
