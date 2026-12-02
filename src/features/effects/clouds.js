// G4 effect: moving clouds over the painted sky (Medium/High).
// One sphere around the camera, just inside the sky dome, drawn right after it (renderOrder -9,
// opaque pass, no depth) with alpha blending. The fragment shader projects the view direction
// onto a flat cloud layer and adds a few noise layers (data/quality.json → skyClouds = how many)
// that drift with the wind. Colours follow the time of day (data/effects.json → clouds.colors)
// and the rain (thicker, greyer). The painted sky (world/sky.js) is not changed.

import * as THREE from 'three';

const vertexShader = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Value noise that repeats every 289 cells, so the CPU can wrap the wind offset (keeps the
// numbers small on phones after hours of play).
const fragmentShader = /* glsl */`
  uniform vec2 uOffset; uniform float uCover; uniform float uSoft; uniform float uOpacity;
  uniform float uHeight; uniform float uScale; uniform float uHorizon; uniform float uSunGlow;
  uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uSunDir;
  varying vec3 vDir;
  float hash(vec2 i) {
    i = mod(i, 289.0);
    return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    vec3 d = normalize(vDir);
    if (d.y < 0.005) discard;
    vec2 p = d.xz / (d.y + uHeight) * uScale + uOffset;
    float n = 0.0, a = 0.5, sum = 0.0;
    for (int i = 0; i < OCTAVES; i++) {
      n += a * noise(p); sum += a;
      p = p * 2.07 + vec2(17.3, 9.1);
      a *= 0.5;
    }
    n /= sum;
    float edge = 1.0 - uCover;
    float c = smoothstep(edge - uSoft * 0.5, edge + uSoft, n);
    float thick = clamp((n - edge) / max(uCover, 0.05), 0.0, 1.0);
    vec3 col = mix(uLit, uShade, smoothstep(0.0, 0.9, thick));
    col += uLit * pow(max(dot(d, uSunDir), 0.0), 6.0) * uSunGlow * (1.0 - thick * 0.6);
    float alpha = c * uOpacity * smoothstep(0.0, uHorizon, d.y);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Clouds {
  /**
   * @param {object} game
   * @param {object} cfg     data/effects.json → clouds
   * @param {number} octaves data/quality.json → skyClouds
   */
  constructor(game, cfg, octaves) {
    this.game = game;
    this.cfg = cfg;
    this.offset = new THREE.Vector2(Math.random() * 100, Math.random() * 100);
    this.keys = cfg.colors.map((k) => ({ hour: k.hour, lit: new THREE.Color(k.lit), shade: new THREE.Color(k.shade) }));
    this.rainLit = new THREE.Color(cfg.rainLit);
    this.rainShade = new THREE.Color(cfg.rainShade);
    const u = this.uniforms = {
      uOffset: { value: this.offset }, uCover: { value: cfg.cover[0] }, uSoft: { value: cfg.softness },
      uOpacity: { value: cfg.opacity[0] }, uHeight: { value: cfg.height }, uScale: { value: cfg.scale },
      uHorizon: { value: cfg.horizonFade }, uSunGlow: { value: cfg.sunGlow },
      uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: u, defines: { OCTAVES: Math.max(1, octaves | 0) },
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false,
      // Opaque pass (drawn right after the sky dome, before the city) but still alpha-blended.
      transparent: false, blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    material.name = 'sky-clouds';
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), material);
    this.mesh.name = 'sky-clouds';
    this.mesh.renderOrder = -9; // sky dome is -10
    this.mesh.frustumCulled = false;
    this.mesh.userData.noCastShadow = true;
    // Follow the camera exactly (like the sky dome) whatever camera renders it.
    this.mesh.onBeforeRender = (r, s, camera) => {
      const sky = game.world.sky;
      this.mesh.position.copy(camera.position);
      this.mesh.scale.setScalar(sky.radius * 0.97);
      this.mesh.updateMatrixWorld();
    };
    game.scene.add(this.mesh);
  }

  /** Lit / shade colour at this hour (keys blended with smoothstep like dayNight). */
  colorsAt(hour, lit, shade) {
    const K = this.keys;
    let i = 0;
    while (i < K.length - 2 && hour > K[i + 1].hour) i++;
    const a = K[i], b = K[i + 1];
    let t = Math.min(1, Math.max(0, (hour - a.hour) / Math.max(1e-3, b.hour - a.hour)));
    t = t * t * (3 - 2 * t);
    lit.copy(a.lit).lerp(b.lit, t);
    shade.copy(a.shade).lerp(b.shade, t);
  }

  update(dt, ctx) {
    const c = this.cfg, u = this.uniforms;
    this.offset.x = (this.offset.x + c.wind[0] * dt * 60) % 289;
    this.offset.y = (this.offset.y + c.wind[1] * dt * 60) % 289;
    this.colorsAt(ctx.hour, u.uLit.value, u.uShade.value);
    const r = ctx.rain;
    u.uLit.value.lerp(this.rainLit, r * 0.85);
    u.uShade.value.lerp(this.rainShade, r * 0.85);
    // At night the rain clouds stay dark (the grey would glow against the night sky).
    if (ctx.dark > 0) { u.uLit.value.multiplyScalar(1 - ctx.dark * r * 0.6); u.uShade.value.multiplyScalar(1 - ctx.dark * r * 0.6); }
    u.uCover.value = c.cover[0] + (c.cover[1] - c.cover[0]) * r;
    u.uOpacity.value = c.opacity[0] + (c.opacity[1] - c.opacity[0]) * r;
    u.uSunDir.value.copy(this.game.world.sky.sunDir);
    this.mesh.visible = !ctx.indoors;
  }

  report() {
    return { visible: this.mesh.visible, octaves: this.mesh.material.defines.OCTAVES, cover: this.uniforms.uCover.value };
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
