// Repaints a baked-texture car (2026-12-03). Used by ./realModels.js (buildTextured).
//
// Some of the owner's cars (the traffic pack: sedan, muscle car, SUV) have their body colour baked
// into the texture, so the usual "Paint" mesh trick cannot change it. Instead, every texture pixel
// whose hue is close to the car's own body colour is repainted in the vehicle's paint colour,
// keeping the pixel's light and shade. Windows, tyres, lights and chrome keep their colours.
// Result: one small canvas texture per model + paint colour (cached by realModels.js).
//
// Data: data/vehicles.json → types.<id>.model.recolor { "<asset id>": "#body colour in the texture" }
//       and realModels.recolor { hueTolerance, minSaturation } (how close a pixel must be).

import * as THREE from 'three';

let cfg = { hueTolerance: 0.06, minSaturation: 0.18 };

/** Called once by loadVehicleModels with data/vehicles.json → realModels.recolor. */
export function setRecolorConfig(c) {
  if (c) cfg = { ...cfg, ...c };
}

/** The texture's body colour for this template, or null when it is not repainted. */
export function recolorKey(template, M) {
  const id = template.userData.assetId;
  return (id && M.recolor?.[id]) || null;
}

const _hsl = { h: 0, s: 0, l: 0 };
const _c = new THREE.Color();

/** A copy of `map` with the `key` colour replaced by `paint`. */
export function recolorMap(map, key, paint) {
  const img = map?.image;
  if (!img) return map;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  // Work in sRGB numbers (what the canvas holds), so no colour-space conversion is needed.
  const k = new THREE.Color().setStyle(key, THREE.NoColorSpace).getHSL({}, THREE.NoColorSpace);
  const p = new THREE.Color().setStyle(paint, THREE.NoColorSpace);
  const tol = cfg.hueTolerance, minS = cfg.minSaturation;
  for (let i = 0; i < px.length; i += 4) {
    _c.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, THREE.NoColorSpace).getHSL(_hsl, THREE.NoColorSpace);
    let dh = Math.abs(_hsl.h - k.h);
    dh = Math.min(dh, 1 - dh);
    if (dh > tol || _hsl.s < minS) continue;
    const shade = Math.min(2, _hsl.l / Math.max(0.05, k.l)); // lighter or darker than the base colour
    px[i] = Math.min(255, p.r * shade * 255);
    px[i + 1] = Math.min(255, p.g * shade * 255);
    px[i + 2] = Math.min(255, p.b * shade * 255);
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = map.colorSpace;
  tex.flipY = map.flipY;
  tex.wrapS = map.wrapS;
  tex.wrapT = map.wrapT;
  return tex;
}
