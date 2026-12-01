// Real helicopter models (Roadmap 2 S9), shared by the helicopters feature (flyable ones) and the
// police feature (the 5-star police helicopter). Files: assets/helicopters/*.glb, made by
// tools/heli-kit/pack-heli.mjs — three nodes (body, rotor, tail) and ROLE materials
// (Paint, Glass, Dark, Metal, Interior, Red) that are repainted here per helicopter.
// Metres, nose towards +z, rotor axis at x = z = 0, the lowest point (skids / wheels) at y = 0.
//
//   const glb = await loadHeliGlb(game, assetId, colors, cacheKey)
//       → { obj, rotor, tail } or null (no such asset id / the file failed: keep the code-built one)
//   colors = { body, glass, dark, metal?, interior?, red? } ('#rrggbb')
// The rotor spins round its own y axis, the tail rotor round its own x axis (like the code-built ones).

import * as THREE from 'three';

const materialSets = new Map(); // cacheKey → { role → material } (shared by every copy of that paint)

function materialsFor(key, C) {
  if (materialSets.has(key)) return materialSets.get(key);
  const make = (hex, o = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5, metalness: 0.25, ...o });
  const set = {
    Paint: make(C.body, { roughness: 0.42, metalness: 0.3 }),
    Glass: make(C.glass || '#1d3346', { roughness: 0.08, metalness: 0.6 }),
    Dark: make(C.dark || '#1a1c20', { roughness: 0.6 }),
    Metal: make(C.metal || '#8a9096', { metalness: 0.55 }),
    Interior: make(C.interior || '#4f544c', { roughness: 0.8, metalness: 0 }),
    Red: make(C.red || '#c41010'),
  };
  materialSets.set(key, set);
  return set;
}

export async function loadHeliGlb(game, assetId, colors, cacheKey = assetId) {
  if (!assetId || !game.assets.url(assetId)) return null;
  let root;
  try {
    root = await game.assets.load(assetId);
  } catch {
    return null;
  }
  const obj = root.clone(true); // geometry is shared, only the node tree is copied
  const mats = materialsFor(cacheKey, colors);
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.material = mats[o.material?.name] || mats.Paint;
    o.castShadow = true;
  });
  return { obj, rotor: obj.getObjectByName('rotor') || null, tail: obj.getObjectByName('tail') || null };
}
