// Park grass, flowers and lake lilies (Roadmap 2 G3) — planned per layout piece, drawn instanced
// (one InstancedMesh per kind per chunk, the shared vertex-colour prop material).
//   planPlants(p, ctx) → { [kind]: [{ x, y, z, rot, s, sy?, h }] }   (cached: p.groundPlants)
//     s = height in metres (models are packed 1 m tall) or, with `size`, metres across;
//     h = 0..1 hash: an item is drawn when h < quality.parkPlants (Medium draws fewer).
//   plantMeshes(plan, models, material, keep) → InstancedMesh[]
// Where: KIND.PARK pieces (minus the pond and the lake-side walkway), grass plots of ordinary
// blocks (data/ground.json → parks.lawns), lilies on the lakes / ponds listed in lilies.lakes.
// Nothing is planted where the collision world has something solid (trees, poles, walls).
// Models: assets/nature/parks.glb (Kenney Nature Kit, CC0) — see tools/park-kit/parks.json.

import * as THREE from 'three';
import { Rng, hashInts } from '../../core/rng.js';
import { GROUND } from '../../assets/proceduralTextures.js';
import { KIND } from '../layout.js';
import { pieceEdges } from './wear.js';

const LILY_KINDS = ['lily', 'lilySmall'];

/** Pick a kind from { kind: { weight } } with one random number. */
function weighted(kinds, names, r) {
  let total = 0;
  for (const k of names) total += kinds[k].weight ?? 1;
  let x = r * total;
  for (const k of names) { x -= kinds[k].weight ?? 1; if (x <= 0) return k; }
  return names[names.length - 1];
}

/**
 * @param {object} p  layout piece
 * @param {{ layout, cfg, collision, waterLevel }} ctx  cfg = data/ground.json
 */
export function planPlants(p, ctx) {
  if (p.groundPlants) return p.groundPlants;
  const { layout, cfg, collision } = ctx;
  const out = {};
  p.groundPlants = out;
  const P = cfg.parks, K = P.kinds;
  const rng = new Rng(hashInts(layout.seed, p.i, p.j, 8203));
  const add = (kind, x, z, y, extra = {}) => {
    (out[kind] ||= []).push({ x, y, z, rot: rng.range(0, Math.PI * 2), s: rng.range(...(K[kind]?.height || [1, 1])), h: rng.next(), ...extra });
  };
  const grassNames = ['tuft', 'tuftTall'].filter((k) => K[k]);
  const flowerNames = Object.keys(K).filter((k) => k.startsWith('flower'));

  /** Plant a rectangle: flower beds, loose flowers, shrubs, tufts. skip(x, z) = keep clear. */
  const plantRect = (x0, z0, x1, z1, y, skip, share = 1) => {
    if (x1 - x0 < 1 || z1 - z0 < 1) return;
    const area = (x1 - x0) * (z1 - z0);
    const free = (x, z) => !skip(x, z) && !collision.isBlocked(x, z, P.clear);
    const beds = [];
    for (let k = Math.round(P.beds * area / 1000 * share * rng.range(0.6, 1.4)); k > 0; k--) {
      const r = rng.range(...P.bedRadius);
      if (x1 - x0 < 2 * r + 2 || z1 - z0 < 2 * r + 2) break;
      const bx = rng.range(x0 + r + 1, x1 - r - 1), bz = rng.range(z0 + r + 1, z1 - r - 1);
      if (!free(bx, bz)) continue;
      beds.push({ x: bx, z: bz, r });
      const main = weighted(K, flowerNames, rng.next());
      for (let f = rng.int(...P.flowersPerBed); f > 0; f--) {
        const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * r;
        const x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d;
        if (free(x, z)) add(rng.chance(0.65) ? main : weighted(K, flowerNames, rng.next()), x, z, y);
      }
    }
    const inBed = (x, z) => beds.some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + 0.3) ** 2);
    const scatter = (perM2, pick) => {
      if (perM2 <= 0) return;
      const cell = 1 / Math.sqrt(perM2 * share);
      for (let z = z0 + cell * 0.5; z < z1; z += cell) {
        for (let x = x0 + cell * 0.5; x < x1; x += cell) {
          const px = x + rng.range(-0.45, 0.45) * cell, pz = z + rng.range(-0.45, 0.45) * cell;
          if (px < x0 || px > x1 || pz < z0 || pz > z1 || inBed(px, pz) || !free(px, pz)) continue;
          add(pick(), px, pz, y);
        }
      }
    };
    if (grassNames.length) scatter(P.density, () => weighted(K, grassNames, rng.next()));
    if (K.shrub) scatter(P.shrubs, () => 'shrub');
    if (flowerNames.length) scatter(P.scattered, () => weighted(K, flowerNames, rng.next()));
  };

  if (p.kind === KIND.PARK) {
    const m = 0.7;
    const q = p.pond; // keep the pond and its stone rim clear
    const skip = (x, z) => !!q && x > q.x0 - 1.6 && x < q.x1 + 1.6 && z > q.z0 - 1.6 && z < q.z1 + 1.6;
    plantRect(p.x + m, p.z + m, p.x + p.w - m, p.z + p.d - m, p.y, skip);
  } else if (p.kind === KIND.BLOCK && P.lawns && !p.landmark && p.content) {
    for (const t of p.content.patches) {
      if (t.lane || t.tile !== GROUND.GRASS) continue;
      plantRect(t.x0 + 0.5, t.z0 + 0.5, t.x1 - 0.5, t.z1 - 0.5, p.y, () => false, 0.7);
    }
  }

  // Lilies near the banks of the listed lakes / ponds.
  const L = cfg.lilies;
  const lake = p.area && L?.lakes.includes(p.area.id);
  if (lake && (p.kind === KIND.WATER || p.pond)) {
    const y = ctx.waterLevel + 0.012;
    let banks = [];
    if (p.kind === KIND.WATER) {
      for (const e of pieceEdges(p)) {
        const n = layout.piece(p.i + e.nx, p.j + e.nz);
        if (n && n.kind !== KIND.WATER) banks.push(e);
      }
    } else {
      const r = p.pond; // the pond rectangle seen from inside: edges point out of the water
      banks = pieceEdges({ x: r.x0, z: r.z0, w: r.x1 - r.x0, d: r.z1 - r.z0 });
    }
    for (const e of banks) {
      const dirx = (e.x1 - e.x0) / e.len, dirz = (e.z1 - e.z0) / e.len;
      const walk = p.walkSides?.has(e.side) ? cfg.walkways.width : 0; // start beyond the walkway
      for (let c = Math.round(L.clusters * e.len / 100 * rng.range(0.5, 1.5)); c > 0; c--) {
        const s = rng.range(2, e.len - 2), out0 = walk + rng.range(...L.out);
        for (let k = rng.int(...L.padsPerCluster); k > 0; k--) {
          const ds = rng.range(-1.6, 1.6), dout = Math.max(walk + 0.5, out0 + rng.range(-1.2, 1.2));
          const x = e.x0 + dirx * (s + ds) - e.nx * dout, z = e.z0 + dirz * (s + ds) - e.nz * dout;
          const kind = rng.chance(L.flowerShare) ? 'lily' : 'lilySmall';
          (out[kind] ||= []).push({ x, y, z, rot: rng.range(0, Math.PI * 2), size: rng.range(...L.size), h: rng.next() });
        }
      }
    }
  }
  return out;
}

const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * InstancedMeshes for the plants of several pieces.
 * @param {Array<object>} plans  planPlants() results
 * @param {Map<string,{geo:THREE.BufferGeometry, width:number}>} models  kind → geometry (1 m tall)
 * @param {THREE.Material} material  @param {number} keep  quality.parkPlants (0..1)
 * @param {number} thickness  metres: lily pads are squashed to this height
 */
export function plantMeshes(plans, models, material, keep, thickness = 0.05) {
  const lists = new Map();
  for (const plan of plans) {
    for (const kind in plan) {
      if (!models.has(kind)) continue;
      const keepAll = LILY_KINDS.includes(kind); // lilies do not thin out on Medium
      for (const it of plan[kind]) if (keepAll || it.h < keep) (lists.get(kind) || lists.set(kind, []).get(kind)).push(it);
    }
  }
  const meshes = [];
  for (const [kind, items] of lists) {
    if (!items.length) continue;
    const { geo, width } = models.get(kind);
    const mesh = new THREE.InstancedMesh(geo, material, items.length);
    items.forEach((it, i) => {
      if (it.size) { const s = it.size / width; sc.set(s, thickness, s); } else sc.setScalar(it.s);
      m4.compose(v.set(it.x, it.y, it.z), qt.setFromAxisAngle(UP, it.rot), sc);
      mesh.setMatrixAt(i, m4);
    });
    mesh.computeBoundingSphere();
    mesh.name = `park-${kind}`;
    mesh.userData.noCastShadow = true; // tiny plants: shadows received, none cast (cheap)
    meshes.push(mesh);
  }
  return meshes;
}
