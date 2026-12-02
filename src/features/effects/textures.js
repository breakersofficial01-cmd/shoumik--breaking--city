// G4: small soft pictures painted in code for the effects (nothing to download).
//   streak  long soft streak, bright at the far end (v = 1)   → wet-road reflections
//   beam    headlight beam on the road, narrow + bright at v = 1, wide + faint at v = 0
//   pool    round soft spot                                   → tail-light glow on the road
// White on black; the effects colour them per copy (instanceColor) and add them (additive).

import * as THREE from 'three';

function paint(w, h, fn) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = Math.max(0, Math.min(1, fn((x + 0.5) / w, 1 - (y + 0.5) / h)));
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(v * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let cache = null;

/** The three pictures (made once, shared by every effect). */
export function effectTextures() {
  if (cache) return cache;
  // Fine vertical streaks so the reflection looks broken up by the wet asphalt.
  const ripple = (u) => 0.75 + 0.25 * Math.sin(u * 37.0) * Math.sin(u * 13.0 + 1.3);
  cache = {
    streak: paint(32, 128, (u, v) => {
      const across = Math.exp(-((u - 0.5) ** 2) / 0.02);
      const along = smooth(1.0, 0.82, v) * (0.25 + 0.75 * v) * smooth(0.0, 0.25, v);
      return across * along * ripple(u);
    }),
    beam: paint(64, 128, (u, v) => {
      const half = 0.08 + 0.42 * (1 - v);            // narrow at the car, wide far away
      const across = 1 - smooth(half * 0.55, half, Math.abs(u - 0.5));
      const along = smooth(1.0, 0.9, v) * (0.15 + 0.85 * v ** 1.6) * smooth(0.0, 0.3, v);
      return across * along;
    }),
    pool: paint(64, 64, (u, v) => {
      const r = Math.hypot(u - 0.5, v - 0.5) * 2;
      return (1 - smooth(0, 1, r)) ** 2;
    }),
  };
  return cache;
}
