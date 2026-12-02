// Rich water (Roadmap 2 G3, Medium/High — quality.waterLook). A MeshStandardMaterial whose normal
// is bent by four moving waves (and fast small ripples in the rain), so the sky reflection breaks
// up and the sun sparkles on the lakes. The Buriganga (waterKind 1) and the sea (2) flow and have
// stronger waves. Settings: data/ground.json → water.rich. Used by src/world/water.js → setLook().
// The waves fade out with distance so far water does not shimmer.

import * as THREE from 'three';

/**
 * @param {THREE.MeshStandardMaterial} base  the plain water material (its ripple map is reused)
 * @param {object} R  data/ground.json → water.rich
 * @returns {{ material: THREE.MeshStandardMaterial, update(dt:number, rain:number):void }}
 */
export function makeRichWater(base, R) {
  const material = new THREE.MeshStandardMaterial({
    map: base.map, vertexColors: true,
    roughness: R.roughness, metalness: 0, envMapIntensity: R.envIntensity,
  });
  material.name = 'water-rich';
  const waves = (R.waves || []).slice(0, 4);
  while (waves.length < 4) waves.push([1, 0, 1, 0]);
  const u = {
    uWTime: { value: 0 },
    uWStrength: { value: R.waveStrength },
    uWRain: { value: 0 },
    uWFlow: { value: R.riverFlow },
    uWRiver: { value: R.riverWaves },
    uWMap: { value: R.mapStrength },
    // Each wave: direction (normalised), wave number k = 2π/λ, strength.
    uWDir: { value: waves.map(([x, z]) => new THREE.Vector2(x, z).normalize()) },
    uWK: { value: new THREE.Vector4(...waves.map((w) => (2 * Math.PI) / w[2])) },
    uWA: { value: new THREE.Vector4(...waves.map((w) => w[3])) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute float waterKind;\nvarying float vWKind;\nvarying vec2 vWPos;\nvoid main() {\n  vWKind = waterKind;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vWPos = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `
        uniform float uWTime; uniform float uWStrength; uniform float uWRain; uniform float uWFlow;
        uniform float uWRiver; uniform float uWMap;
        uniform vec2 uWDir[4]; uniform vec4 uWK; uniform vec4 uWA;
        varying float vWKind; varying vec2 vWPos;
        // Slope (d height / dx, dz) of one travelling wave; speed from deep-water waves (√(g·k)).
        vec2 bcWave(vec2 p, vec2 d, float k, float a) {
          float ph = dot(d, p) * k - sqrt(9.81 * k) * uWTime;
          return d * cos(ph) * a;
        }
        void main() {`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 bcRipple = texture2D(map, vMapUv);
          diffuseColor *= mix(vec4(1.0), bcRipple, uWMap);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float moving = step(0.5, vWKind);                // river and sea flow, lakes stand still
          vec2 p = vWPos - vec2(uWFlow * uWTime * moving, 0.0);
          vec2 g = bcWave(p, uWDir[0], uWK.x, uWA.x) + bcWave(p, uWDir[1], uWK.y, uWA.y)
                 + bcWave(p, uWDir[2], uWK.z, uWA.z) + bcWave(p, uWDir[3], uWK.w, uWA.w);
          g *= mix(1.0, uWRiver, moving);
          // Rain: fast small ripples on top.
          g += (bcWave(p, vec2(0.6, 0.8), 17.0, 1.0) + bcWave(p, vec2(-0.9, 0.44), 23.0, 0.8)) * uWRain;
          float fade = 1.0 / (1.0 + length(vViewPosition) / 45.0); // calmer far away: no shimmer
          vec3 nW = normalize(vec3(-g.x * uWStrength * fade, 1.0, -g.y * uWStrength * fade));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        }`);
  };
  material.customProgramCacheKey = () => 'bc-water-rich';
  return {
    material,
    update(dt, rain) {
      u.uWTime.value = (u.uWTime.value + dt * (R.speed ?? 1)) % 3600;
      u.uWRain.value = rain * (R.rainRipples ?? 0);
    },
  };
}
