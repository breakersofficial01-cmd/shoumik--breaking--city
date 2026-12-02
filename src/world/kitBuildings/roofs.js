// Rooftop details (Roadmap 2 G2): AC units, dish antennas, solar panels and water tanks on the
// roofs of code-built AND kit buildings, Medium/High only (data/quality.json → roofDetails).
// All code-built (no download): one small vertex-coloured geometry per kind (makeRoofKit), and
// per chunk ONE merged mesh with the shared prop material (1 draw call), shown only near Shoumik
// (chunks.js toggles it together with the kit buildings).
//
//   planRoof(b, roof, R, district, avoid, out)  adds items { kind, x, y, z, rot, s } for one roof
//   mergeRoofItems(items, kit)                  → BufferGeometry (position, normal, color)
// Placement is a fixed hash of the building (no Rng calls: the city never changes); it keeps a
// margin from the roof edge and keeps clear of the stair room and the black water tanks.
// Numbers: data/kitBuildings.json → roof.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hashInts } from '../../core/rng.js';

const col = new THREE.Color();

/** Paint a whole geometry one colour (linear) and make it non-indexed. */
function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  col.set(hex);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

const box = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

/** One geometry per kind; every kind stands on y = 0, centred on x/z = 0, front = +z. */
export function makeRoofKit(K) {
  const kit = {};
  const a = K.ac;
  if (a) {
    const [w, h, d] = a.size;
    kit.ac = mergeGeometries([
      box(w, h, d, 0, h / 2 + 0.06, 0, a.body),
      box(w * 0.9, 0.06, d * 0.8, 0, 0.03, 0, a.fan),                                                       // feet
      paint(new THREE.CircleGeometry(h * 0.36, 10).translate(w * 0.18, h / 2 + 0.06, d / 2 + 0.005), a.fan), // fan grille
      box(w * 0.28, h * 0.7, 0.02, -w * 0.3, h / 2 + 0.06, d / 2 + 0.01, a.fan),                           // vents
    ]);
  }
  const s = K.dish;
  if (s) {
    const r = s.radius;
    const dish = paint(new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.32), s.body);
    dish.rotateX(-Math.PI * 0.62).translate(0, s.pole + r * 0.2, 0.05);
    kit.dish = mergeGeometries([
      paint(new THREE.CylinderGeometry(0.035, 0.05, s.pole, 6).translate(0, s.pole / 2, 0), s.poleColor),
      box(0.5, 0.08, 0.5, 0, 0.04, 0, s.poleColor),
      dish,
      paint(new THREE.CylinderGeometry(0.015, 0.015, r * 1.1, 4).rotateX(Math.PI * 0.38).translate(0, s.pole + r * 0.45, r * 0.35), s.poleColor),
    ]);
  }
  const p = K.solar;
  if (p) {
    const [w, l] = p.size;
    const t = p.tilt * Math.PI / 180;
    const panel = mergeGeometries([box(w, 0.05, l, 0, 0, 0, p.frame), box(w * 0.94, 0.02, l * 0.95, 0, 0.03, 0, p.panel)]);
    panel.rotateX(-t).translate(0, p.legs + Math.sin(t) * l / 2, 0);
    const legH = p.legs + Math.sin(t) * l;
    kit.solar = mergeGeometries([
      panel,
      box(0.05, legH, 0.05, -w * 0.42, legH / 2, -l * 0.42, p.frame),
      box(0.05, legH, 0.05, w * 0.42, legH / 2, -l * 0.42, p.frame),
      box(0.05, p.legs, 0.05, -w * 0.42, p.legs / 2, l * 0.42, p.frame),
      box(0.05, p.legs, 0.05, w * 0.42, p.legs / 2, l * 0.42, p.frame),
    ]);
  }
  const k = K.tank;
  if (k) {
    // White parts take the tank colour per item (tint); the stand stays dark.
    kit.tank = mergeGeometries([
      paint(new THREE.CylinderGeometry(k.radius, k.radius, k.height, 8).translate(0, k.legs + k.height / 2, 0), '#ffffff'),
      paint(new THREE.CylinderGeometry(k.radius * 0.35, k.radius * 0.35, 0.12, 8).translate(0, k.legs + k.height + 0.06, 0), '#ffffff'),
      box(k.radius * 2.1, 0.08, k.radius * 2.1, 0, k.legs, 0, '#55585c'),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => box(0.07, k.legs, 0.07, sx * k.radius * 0.8, k.legs / 2, sz * k.radius * 0.8, '#55585c')),
    ]);
  }
  return kit;
}

/** Fixed 0..1 number per building + purpose. */
const h01 = (seed, a, b = 0) => (hashInts(seed, a, b) % 100000) / 100000;

/** Pick a kind from a weighted mix with a 0..1 number. */
function pickKind(mix, u) {
  let total = 0;
  for (const w of Object.values(mix)) total += w;
  let t = u * total;
  for (const [k, w] of Object.entries(mix)) { if ((t -= w) < 0) return k; }
  return Object.keys(mix)[0];
}

/**
 * Plan the rooftop items of one building.
 * @param {object} b        building spec (blockgen.js); b.stairRoom is set by buildingMesher.js
 * @param {{x0:number,z0:number,x1:number,z1:number,y:number, spots?:number[][], kit?:boolean}} roof
 *        the flat roof rectangle (world), its height and, for kit buildings, the free spots
 *        measured on the model (world [x, z] pairs) used instead of a grid
 * @param {object} R        data/kitBuildings.json → roof
 * @param {string} district district id (picks the mix)
 * @param {Array<{x:number,z:number,r:number}>} avoid  water tanks already on this roof
 * @param {Array} out       items are pushed here
 */
export function planRoof(b, roof, R, district, avoid, out) {
  const mix = R.mix[district] || R.mix.default;
  const w = roof.x1 - roof.x0, d = roof.z1 - roof.z0;
  if (w < 3 || d < 3) return;
  const max = roof.kit ? R.kitMax : R.max;
  const want = Math.min(max, Math.round(w * d / 100 * R.perArea * (0.5 + h01(b.seed, 901))));
  if (want <= 0) return;
  // Candidate spots: the kit's measured free points, or a grid inside the margin.
  let cand = roof.spots;
  if (!cand) {
    cand = [];
    const m = R.margin;
    const nx = Math.max(1, Math.floor((w - 2 * m) / R.spacing)), nz = Math.max(1, Math.floor((d - 2 * m) / R.spacing));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      cand.push([roof.x0 + m + (i + 0.5) * (w - 2 * m) / nx, roof.z0 + m + (j + 0.5) * (d - 2 * m) / nz]);
    }
  }
  if (!cand.length) return;
  const sr = b.stairRoom;
  const taken = [...avoid];
  let n = 0;
  for (let k = 0; k < cand.length * 2 && n < want; k++) {
    const [x, z] = cand[hashInts(b.seed, 907, k) % cand.length];
    if (sr && x > sr.x0 - 1 && x < sr.x1 + 1 && z > sr.z0 - 1 && z < sr.z1 + 1) continue;
    if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + R.spacing * 0.6)) continue;
    const kind = pickKind(mix, h01(b.seed, 911, k));
    const kindCfg = R.kinds[kind];
    if (!kindCfg) continue;
    // Solar panels all face the same way (+z); the rest turn in steps of 90°.
    const rot = kind === 'solar' ? 0 : Math.floor(h01(b.seed, 913, k) * 4) * Math.PI / 2;
    const item = { kind, x, y: roof.y, z, rot, s: 0.9 + 0.2 * h01(b.seed, 917, k) };
    if (kind === 'tank') item.tint = kindCfg.colors[hashInts(b.seed, 919, k) % kindCfg.colors.length];
    if (kind === 'solar') {
      // A short row of panels side by side (each must stay on the roof).
      const [r0, r1] = kindCfg.rows;
      const count = r0 + Math.floor(h01(b.seed, 921, k) * (r1 - r0 + 1));
      for (let i = 0; i < count; i++) {
        const px = x + (i - (count - 1) / 2) * kindCfg.size[0] * 1.05;
        if (px < roof.x0 + 0.6 || px > roof.x1 - 0.6 || z - kindCfg.size[1] / 2 < roof.z0 + 0.2 || z + kindCfg.size[1] / 2 > roof.z1 - 0.2) continue;
        out.push({ ...item, x: px });
      }
      taken.push({ x, z, r: kindCfg.size[0] * count * 0.55 });
    } else {
      out.push(item);
      taken.push({ x, z, r: 0.6 });
    }
    n++;
  }
}

/**
 * Bake placed items into ONE non-indexed geometry (position, normal, colour).
 * @param {Array<{kind:string,x:number,y:number,z:number,rot:number,s:number,tint?:string}>} items
 * @param {object} kit  makeRoofKit() result
 */
export function mergeRoofItems(items, kit) {
  let total = 0;
  for (const it of items) total += kit[it.kind]?.attributes.position.count || 0;
  if (!total) return null;
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3);
  let o = 0;
  const tint = new THREE.Color();
  for (const it of items) {
    const geo = kit[it.kind];
    if (!geo) continue;
    const pos = geo.attributes.position, nor = geo.attributes.normal, cl = geo.attributes.color;
    const c = Math.cos(it.rot), sn = Math.sin(it.rot), s = it.s;
    if (it.tint) tint.set(it.tint);
    for (let i = 0; i < pos.count; i++, o += 3) {
      const x = pos.getX(i) * s, y = pos.getY(i) * s, z = pos.getZ(i) * s;
      P[o] = it.x + x * c + z * sn; P[o + 1] = it.y + y; P[o + 2] = it.z - x * sn + z * c;
      const nx = nor.getX(i), nz = nor.getZ(i);
      N[o] = nx * c + nz * sn; N[o + 1] = nor.getY(i); N[o + 2] = -nx * sn + nz * c;
      const white = cl.getX(i) > 0.99 && cl.getY(i) > 0.99 && cl.getZ(i) > 0.99;
      if (it.tint && white) { C[o] = tint.r; C[o + 1] = tint.g; C[o + 2] = tint.b; } else { C[o] = cl.getX(i); C[o + 1] = cl.getY(i); C[o + 2] = cl.getZ(i); }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.computeBoundingSphere();
  return out;
}
