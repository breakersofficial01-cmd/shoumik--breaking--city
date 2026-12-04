// In-page half of tools/car-kit/pack-textured.js (headless Chromium, three r170).
// pack(recipe) loads /src/<recipe.src>, sorts every mesh part by tools/car-kit/textured.json and
// POSTs <id>.glb with up to three meshes, in the file's own units (the game fits the size):
//   Body  – everything textured, UVs moved into ONE atlas (a grid cell per source image, plus a
//           bottom strip of small swatches for flat colours and white)
//   Paint – the parts the game recolours; UVs point at the white swatch
//   Wheel – wheel parts (positions only; the game reads where the wheels are)
// glTF UV (0,0) is the TOP-left of the image, like canvas pixels, so no flipping anywhere.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Case-insensitive substring match on the mesh or material name; "^abc" = the name STARTS with abc.
const match = (n, k) => (k.startsWith('^') ? n.startsWith(k.slice(1).toLowerCase()) : n.includes(k.toLowerCase()));
const has = (list, ...names) => (list || []).some((k) => names.some((n) => match((n || '').toLowerCase(), k)));

/**
 * split (2026-12-04, the owner's tank): keep only the triangles of one part of the model, by the
 * height of their centre in the file's units after `turn`: part "turret" = above split.y, "hull" =
 * at or below it; anything above split.dropAbove (a whip antenna) is dropped from both.
 */
function splitPiece(piece, S) {
  const p = piece.attributes.position, keep = [];
  for (let t = 0; t < p.count; t += 3) {
    const y = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3;
    if (S.dropAbove !== undefined && y > S.dropAbove) continue;
    if ((S.part === 'turret') === (y > S.y)) keep.push(t);
  }
  if (keep.length * 3 === p.count) return piece;
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(piece.attributes)) {
    const n = a.itemSize, arr = new a.array.constructor(keep.length * 3 * n);
    keep.forEach((t, i) => arr.set(a.array.subarray(t * n, (t + 3) * n), i * 3 * n));
    out.setAttribute(name, new THREE.BufferAttribute(arr, n));
  }
  return out;
}

/** Split every mesh into one piece per material, sorted into body / paint / wheel. */
function collect(scene, R, stats) {
  const parts = { body: [], paint: [], wheel: [] };
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = [].concat(o.material);
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const gr of groups) {
      const m = mats[gr.materialIndex] || mats[0];
      // keep (2026-12-03): a pack with several vehicles in one file → only this vehicle's parts.
      if (R.keep && !has(R.keep, o.name, m.name)) continue;
      if (has(R.drop, o.name, m.name)) { stats.dropped += gr.count / 3; continue; }
      const cut = (a) => new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize);
      let piece = new THREE.BufferGeometry();
      piece.setAttribute('position', cut(g.attributes.position));
      if (g.attributes.normal) piece.setAttribute('normal', cut(g.attributes.normal));
      else piece.computeVertexNormals();
      piece.setAttribute('uv', g.attributes.uv ? cut(g.attributes.uv) : new THREE.BufferAttribute(new Float32Array(gr.count * 2), 2));
      if (R.split) {
        piece = splitPiece(piece, R.split);
        if (!piece.attributes.position.count) continue;
      }
      stats.kept += piece.attributes.position.count / 3;
      if (has(R.wheels, o.name, m.name)) parts.wheel.push(piece);
      else if (has(R.paint, o.name, m.name)) parts.paint.push({ g: piece, m });
      else parts.body.push({ g: piece, m, flat: Object.entries(R.flat || {}).find(([k]) => has([k], o.name, m.name))?.[1] });
    }
  });
  return parts;
}

/** GLB / glTF or FBX (2026-12-03: some Drive cars are FBX). */
async function load(src) {
  const url = '/src/' + src.split('/').map(encodeURIComponent).join('/');
  if (/\.fbx$/i.test(src)) return new FBXLoader().loadAsync(url);
  return (await new GLTFLoader().loadAsync(url)).scene;
}

/**
 * Turn the model so it stands Y-up with its nose towards +Z (what the game expects).
 * R.up: "z" when the file is Z-up. R.turn: extra quarter turns around Y (1, 2 or 3), found by
 * looking at the packed car (tools/car-kit: the nose must point to +Z).
 */
function stand(root, R) {
  if (R.up === 'z') root.rotateX(-Math.PI / 2);
  if (R.turn) root.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), (R.turn * Math.PI) / 2);
  root.updateMatrixWorld(true);
}

export async function pack(R) {
  const root = await load(R.src);
  if (R.map) {
    // FBX files often point at a texture path from the author's PC: use the file the recipe names.
    const tex = await new THREE.TextureLoader().loadAsync('/src/' + R.map.split('/').map(encodeURIComponent).join('/'));
    root.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { m.map = tex; m.color?.set(0xffffff); }); });
  }
  const holder = new THREE.Group();
  holder.add(root);
  stand(holder, R);
  holder.updateMatrixWorld(true);
  const stats = { dropped: 0, kept: 0 };
  const parts = collect(holder, R, stats);

  // ---- atlas ----
  const S = R.atlas || 1024;
  const strip = Math.round(S / 16);
  const images = [];
  for (const p of parts.body) {
    const img = p.flat ? null : p.m.map?.image;
    if (img && !images.includes(img)) images.push(img);
  }
  const cols = Math.max(1, Math.ceil(Math.sqrt(images.length)));
  const rows = Math.max(1, Math.ceil(images.length / cols));
  const cw = S / cols, ch = (S - strip) / rows;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);
  images.forEach((img, i) => ctx.drawImage(img, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch));
  const swatches = new Map();
  const swatchUV = (hex) => {
    if (!swatches.has(hex)) {
      const i = swatches.size;
      ctx.fillStyle = hex;
      ctx.fillRect(i * strip, S - strip, strip, strip);
      swatches.set(hex, i);
    }
    return [(swatches.get(hex) + 0.5) * strip / S, (S - strip / 2) / S];
  };
  const white = swatchUV('#ffffff');
  const setUV = (g, fn) => {
    const uv = g.attributes.uv.array;
    for (let k = 0; k < uv.length; k += 2) { const r = fn(uv[k], uv[k + 1]); uv[k] = r[0]; uv[k + 1] = r[1]; }
  };
  const pad = 1 / S;
  for (const p of parts.body) {
    const img = p.flat ? null : p.m.map?.image;
    if (!img) {
      const t = swatchUV(p.flat || '#' + (p.m.color ? p.m.color.getHexString() : '888888'));
      setUV(p.g, () => t);
      continue;
    }
    const i = images.indexOf(img);
    const x0 = (i % cols) * cw / S, y0 = Math.floor(i / cols) * ch / S, w = cw / S, h = ch / S;
    setUV(p.g, (u, v) => [x0 + pad + (u - Math.floor(u)) * (w - 2 * pad), y0 + pad + (v - Math.floor(v)) * (h - 2 * pad)]);
    p.tint = p.m.color ? p.m.color.clone() : null; // the material's colour factor, kept as vertex colour
  }
  for (const p of parts.paint) setUV(p.g, () => white);
  for (const p of [...parts.body, ...parts.paint]) {
    const c = p.tint || new THREE.Color(1, 1, 1);
    const n = p.g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    p.g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }

  // ---- write ----
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.5, name: 'Atlas' });
  const out = new THREE.Group();
  out.name = R.id;
  const add = (name, list, material) => {
    if (!list.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), material);
    mesh.name = name;
    out.add(mesh);
  };
  add('Body', parts.body.map((p) => p.g), mat);
  add('Paint', parts.paint.map((p) => p.g), mat);
  const wheels = parts.wheel.map((g) => { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); return c; });
  add('Wheel', wheels, new THREE.MeshStandardMaterial({ color: 0x111111, name: 'Wheel' }));
  const glb = await new GLTFExporter().parseAsync(out, { binary: true });
  await fetch(`/save/${R.id}.glb`, { method: 'POST', body: glb });
  return { ...stats, images: images.length, swatches: swatches.size, body: parts.body.length, paint: parts.paint.length, wheel: parts.wheel.length };
}
