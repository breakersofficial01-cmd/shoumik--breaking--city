// Near fade (2026-12-01, fix for the one-frame black flashes while driving).
//
// The chase camera only steers round BUILDINGS (world.collision, CAMERA boxes). Thin street
// props — tree crowns, lamp posts, poles, benches, scaffolding — are not camera obstacles on
// purpose (pulling the camera in for every lamp post would make it pump in and out). But when
// a car drives along the kerb, the trailing camera passes right through them: for one frame a
// tree crown or a pole sits a few centimetres in front of the lens and, cut by the near plane,
// fills most of the screen with a dark, flat-shaded block (tools/camera-check.js measured it:
// 99 % of the view nearly black).
//
// Fix: the prop materials skip every pixel closer than `hidden` metres to the camera and thin
// out (screen-space dither, no transparency sorting) between `hidden` and `fade` metres. Cost: one
// distance test per prop pixel; no extra draw calls; shadows are unchanged (the shadow pass
// uses its own depth material). Numbers: data/graphics.json → nearFade.
// Debug: ?camprops=0 turns it off (to compare before/after).

import { debug } from '../../core/debug.js';

/** One set of uniforms shared by every patched material. */
const U = { bcNearFade: { value: [0.8, 1.5] } };

/** Set the distances (metres). hidden = nothing drawn closer than this; fade = fully drawn from here. */
export function setNearFade(cfg) {
  const off = !cfg || cfg.enabled === false || debug.flag('camprops') === '0';
  U.bcNearFade.value = off ? [0, 0] : [cfg.hidden, Math.max(cfg.hidden + 0.01, cfg.fade)];
}

/**
 * Patch a Lambert/Phong/Standard material (they all have vViewPosition). Keeps any patch the
 * material already has (cityShading's patchCut on the lamp bulbs).
 * @param {import('three').Material} material
 */
export function addNearFade(material) {
  if (material.userData.bcNearFade) return material;
  material.userData.bcNearFade = true;
  const before = material.onBeforeCompile;
  const beforeKey = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    if (before) before.call(material, shader, renderer);
    shader.uniforms.bcNearFade = U.bcNearFade;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform vec2 bcNearFade;
void main() {
  // Near fade: hide prop pixels right in front of the lens (dithered between x and y metres).
  if (bcNearFade.y > 0.0) {
    float bcD = length(vViewPosition);
    if (bcD < bcNearFade.y) {
      // Interleaved gradient noise: a fixed 0..1 threshold per screen pixel.
      float bcT = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (bcD < bcNearFade.x || bcT > (bcD - bcNearFade.x) / (bcNearFade.y - bcNearFade.x)) discard;
    }
  }`);
  };
  material.customProgramCacheKey = () => `${beforeKey ? beforeKey.call(material) : ''}|bc-nearfade`;
  material.needsUpdate = true;
  return material;
}
