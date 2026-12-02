// Ground marks per layout piece (Roadmap 2 G3) — PURE DATA + geometry builders, no materials.
//   planPiece(p, ctx) → { flat, puddles, walls, rails }  (cached on the piece as p.groundMarks)
//     flat    flat decal quads: cracks, crack webs, patches, oil, manholes, walkway pavers, kerb tops
//     puddles flat quads of the puddle tile (shown only while the ground is wet)
//     walls   vertical quads: black-and-yellow paint on kerb faces
//     rails   water edges of the lake walkways that get a steel railing { x0, z0, x1, z1, nx, nz, y }
//   planWalkways(layout, cfg) → strips; sets p.walkStrips / p.walkSides on lake pieces (once, at start)
//   decalGeometry(flat, walls, px) / railGeometry(rails, cfg, wallH, inset) → BufferGeometry
// Everything comes from hashes of the piece (own Rng seed), never the city's random numbers.
// Settings: data/ground.json (wear, puddles, kerbPaint, walkways).

import * as THREE from 'three';
import { Rng, hashInts } from '../../core/rng.js';
import { KIND, isRaised } from '../layout.js';
import { DECAL, decalUV } from './atlas.js';

const isRoadKind = (p) => p.kind === KIND.ROAD_EW || p.kind === KIND.ROAD_NS || p.kind === KIND.CROSSING;

/** The 4 edges of a piece: points along it, outward normal (nx, nz) and the side letter. */
export function pieceEdges(p) {
  const x0 = p.x, z0 = p.z, x1 = p.x + p.w, z1 = p.z + p.d;
  return [
    { side: 'N', nx: 0, nz: -1, x0, z0, x1, z1: z0, len: p.w },
    { side: 'S', nx: 0, nz: 1, x0, z0: z1, x1, z1, len: p.w },
    { side: 'W', nx: -1, nz: 0, x0, z0, x1: x0, z1, len: p.d },
    { side: 'E', nx: 1, nz: 0, x0: x1, z0, x1, z1, len: p.d },
  ];
}

/**
 * Lake-side walkways: a strip `width` m wide inside every lake piece along each bank (the lakes
 * are bordered by roads). Not along a bridge (a road with water on both sides). Sets
 * p.walkStrips = [{ side, nx, nz, x0, z0, x1, z1 }] and p.walkSides (Set of 'N'|'S'|'E'|'W').
 * @returns {Array<object>} all strips (each also has .piece)
 */
export function planWalkways(layout, cfg) {
  const WK = cfg.walkways, all = [];
  if (!WK?.lakes?.length) return all;
  const W = WK.width;
  const isRoad = (q) => q && (q.kind === KIND.ROAD_EW || q.kind === KIND.ROAD_NS);
  for (const p of layout.pieces) {
    if (p.kind !== KIND.WATER || !WK.lakes.includes(p.area?.id)) continue;
    for (const e of pieceEdges(p)) {
      const n = layout.piece(p.i + e.nx, p.j + e.nz);
      if (!n || n.kind === KIND.WATER) continue;
      const beyond = layout.piece(p.i + 2 * e.nx, p.j + 2 * e.nz);
      if (isRoad(n) && beyond?.kind === KIND.WATER) continue; // a bridge: keeps its own edge
      const r = { side: e.side, nx: e.nx, nz: e.nz, piece: p,
        x0: e.side === 'E' ? p.x + p.w - W : p.x, x1: e.side === 'W' ? p.x + W : p.x + p.w,
        z0: e.side === 'S' ? p.z + p.d - W : p.z, z1: e.side === 'N' ? p.z + W : p.z + p.d };
      (p.walkStrips ||= []).push(r);
      (p.walkSides ||= new Set()).add(e.side);
      all.push(r);
    }
  }
  return all;
}

const countOf = (rng, [a, b], mul) => Math.max(0, Math.round(rng.range(a, b) * mul));

/**
 * Plan the marks of one piece (once; cached).
 * @param {object} p  layout piece
 * @param {{ layout, cfg }} ctx  cfg = data/ground.json
 */
export function planPiece(p, ctx) {
  if (p.groundMarks) return p.groundMarks;
  const { layout, cfg } = ctx;
  const out = { flat: [], puddles: [], walls: [], rails: [] };
  p.groundMarks = out;
  const rng = new Rng(hashInts(layout.seed, p.i, p.j, 8101));
  const dy = cfg.decals.y;
  const did = layout.districts[p.district]?.id;
  if (p.kind === KIND.WATER) {
    // Lake walkway strips: pavers on top, painted kerb on the road side, railing on the water side.
    const WK = cfg.walkways, K = cfg.kerbPaint, kerb = layout.kerb;
    for (const r of p.walkStrips || []) {
      const alongX = r.nz !== 0, len = alongX ? r.x1 - r.x0 : r.z1 - r.z0, width = WK.width;
      for (let s = 0; s < len - 0.01; s += WK.tile) {
        const l = Math.min(WK.tile, len - s);
        const x = alongX ? r.x0 + s + l / 2 : (r.x0 + r.x1) / 2, z = alongX ? (r.z0 + r.z1) / 2 : r.z0 + s + l / 2;
        out.flat.push({ x, y: kerb + dy, z, l, w: width, rot: alongX ? 0 : Math.PI / 2, tile: DECAL.PAVERS, tint: rng.range(0.94, 1.04), uf: l / WK.tile, vf: width / WK.tile });
      }
      // The water edge: the strip side opposite the bank (normal pointing into the lake).
      const ix = r.side === 'W' ? r.x1 : r.side === 'E' ? r.x0 : null, iz = r.side === 'N' ? r.z1 : r.side === 'S' ? r.z0 : null;
      out.rails.push(alongX
        ? { x0: r.x0, z0: iz, x1: r.x1, z1: iz, nx: 0, nz: -r.nz, len, y: kerb }
        : { x0: ix, z0: r.z0, x1: ix, z1: r.z1, nx: -r.nx, nz: 0, len, y: kerb });
      // Kerb paint on the road side, near the ends (the lake road's corners) or all along.
      const full = rng.next() < K.fullShare;
      const spans = full ? [[0, len]] : [[0, Math.min(K.cornerLength, len / 2)], [Math.max(len / 2, len - K.cornerLength), len]];
      const ex = r.side === 'E' ? r.x1 : r.x0, ez = r.side === 'S' ? r.z1 : r.z0; // the bank line
      for (const [a, b] of spans) {
        for (let s = a; s < b - 0.01; s += K.stripe * 2) {
          const l = Math.min(K.stripe * 2, b - s), uf = l / (K.stripe * 2), o = 0.006;
          const A = alongX ? { x: r.x0 + s, z: ez + r.nz * o } : { x: ex + r.nx * o, z: r.z0 + s };
          const B = alongX ? { x: r.x0 + s + l, z: A.z } : { x: A.x, z: r.z0 + s + l };
          out.walls.push({ ax: A.x, az: A.z, bx: B.x, bz: B.z, y0: 0, y1: kerb, nx: r.nx, nz: r.nz, uf, tint: 0.95 });
          const t = K.top / 2;
          out.flat.push({ x: alongX ? (A.x + B.x) / 2 : ex - r.nx * t, y: kerb + dy * 1.5, z: alongX ? ez - r.nz * t : (A.z + B.z) / 2, l, w: K.top, rot: alongX ? 0 : Math.PI / 2, tile: DECAL.KERB, tint: 0.95, uf });
        }
      }
    }
    return out;
  }
  const W = cfg.wear;
  const mul = W.districts?.[did] ?? 1;
  const tint = () => rng.range(W.tint[0], W.tint[1]);

  if (isRoadKind(p)) {
    const ew = p.kind === KIND.ROAD_EW;
    const along = ew ? 0 : Math.PI / 2;            // decal length runs along the road
    const len = ew ? p.w : p.d, half = (ew ? p.d : p.w) / 2;
    const cx = p.x + p.w / 2, cz = p.z + p.d / 2;
    // u = metres along the road from its middle, v = metres across (left/right of the middle).
    const at = (u, v) => (ew ? { x: cx + u, z: cz + v } : { x: cx + v, z: cz + u });
    const y = p.y + dy;
    const spread = p.kind === KIND.CROSSING ? half - 1 : len / 2 - 1;
    const add = (tile, u, v, l, w, rot, t = tint()) => out.flat.push({ ...at(u, v), y, l, w, rot, tile, tint: t });
    if (p.kind !== KIND.CROSSING) {
      for (let k = countOf(rng, W.cracks.count, mul); k > 0; k--) {
        const s = rng.range(...W.cracks.size);
        add(DECAL.CRACK, rng.range(-spread, spread), rng.range(-half + 1, half - 1), s, s * 0.35, along + rng.range(-0.45, 0.45));
      }
      for (let k = countOf(rng, W.webs.count, mul); k > 0; k--) {
        const s = rng.range(...W.webs.size);
        add(DECAL.WEB, rng.range(-spread, spread), rng.range(-half + 2, half - 2), s, s * rng.range(0.7, 1), along + rng.range(-0.3, 0.3));
      }
      for (let k = countOf(rng, W.patches.count, mul); k > 0; k--) {
        const s = rng.range(...W.patches.size);
        add(DECAL.PATCH, rng.range(-spread, spread), rng.range(-half + 1.5, half - 1.5), s, s * rng.range(0.45, 0.9), along + rng.range(-0.06, 0.06), tint() * 1.05);
      }
      if (rng.chance(W.manholes.chance)) {
        const s = W.manholes.size;
        add(DECAL.MANHOLE, rng.range(-spread * 0.8, spread * 0.8), rng.pick([-1, 1]) * half / 2, s, s, rng.range(0, Math.PI), 1);
      }
    }
    // Oil drips in the middle of each lane (left-hand traffic: lanes at ±half/2).
    const oilN = p.kind === KIND.CROSSING ? Math.round((W.oil.atJunctions ?? 2) * mul) : countOf(rng, W.oil.count, mul);
    for (let k = oilN; k > 0; k--) {
      const s = rng.range(...W.oil.size);
      add(DECAL.OIL, rng.range(-spread, spread), rng.pick([-1, 1]) * half / 2 + rng.range(-0.6, 0.6), s, s * rng.range(0.6, 1), rng.range(0, Math.PI));
    }
    // Puddles: along the kerbs (only on a side with a kerb) and a few in the lanes.
    const P = cfg.puddles;
    if (p.kind !== KIND.CROSSING) {
      for (const sgn of [-1, 1]) {
        const nb = ew ? layout.piece(p.i, p.j + sgn) : layout.piece(p.i + sgn, p.j);
        if (!nb || !isRaised(nb)) continue;
        for (let k = countOf(rng, P.gutter, 1); k > 0; k--) {
          const s = rng.range(...P.size);
          const w = s * rng.range(0.35, 0.55);
          out.puddles.push({ ...at(rng.range(-spread, spread), sgn * (half - 0.15 - w / 2 - rng.range(0, 0.5))), y: y + 0.003, l: s, w, rot: along, tile: DECAL.PUDDLE, tint: 1 });
        }
      }
      for (let k = countOf(rng, P.middle, 1); k > 0; k--) {
        const s = rng.range(...P.size);
        out.puddles.push({ ...at(rng.range(-spread, spread), rng.range(-half + 2, half - 2)), y: y + 0.003, l: s, w: s * rng.range(0.5, 0.8), rot: along + rng.range(-0.5, 0.5), tile: DECAL.PUDDLE, tint: 1 });
      }
    }
    return out;
  }

  if (!isRaised(p)) return out;
  const y = p.y;
  // Sidewalk puddles on city blocks (inside the sidewalk ring).
  if (p.kind === KIND.BLOCK) {
    const sw = layout.world.grid.sidewalkWidth;
    for (let k = countOf(rng, cfg.puddles.sidewalk, 1); k > 0; k--) {
      const e = rng.pick(pieceEdges(p));
      const s = rng.range(...cfg.puddles.size) * 0.6;
      const t = rng.range(0.15, 0.85), inset = rng.range(0.6, sw - 0.6);
      out.puddles.push({ x: e.x0 + (e.x1 - e.x0) * t - e.nx * inset, z: e.z0 + (e.z1 - e.z0) * t - e.nz * inset, y: y + dy + 0.003, l: s, w: s * 0.6, rot: e.nx ? Math.PI / 2 : 0, tile: DECAL.PUDDLE, tint: 1 });
    }
  }
  const K = cfg.kerbPaint;
  const kerbMul = K.districts?.[did] ?? 1;
  for (const e of pieceEdges(p)) {
    if (layout.openEdges?.has(`${p.i},${p.j},${e.side}`)) continue;
    const n = layout.piece(p.i + e.nx, p.j + e.nz);
    const dirx = (e.x1 - e.x0) / e.len, dirz = (e.z1 - e.z0) / e.len;
    const pt = (s, inward) => ({ x: e.x0 + dirx * s - e.nx * inward, z: e.z0 + dirz * s - e.nz * inward });
    if (!n || isRaised(n) || n.kind === KIND.WATER) continue;
    // Kerb paint: always near the street corners, the whole side with a chance.
    const full = (hashInts(layout.seed, p.i, p.j, e.nx + 2, e.nz + 5, 8111) % 1000) / 1000 < K.fullShare * kerbMul;
    const spans = full ? [[0, e.len]] : [[0, Math.min(K.cornerLength, e.len / 2)], [Math.max(e.len / 2, e.len - K.cornerLength), e.len]];
    const period = K.stripe * 2;
    const t = rng.range(0.85, 1);
    for (const [a, b] of spans) {
      for (let s = a; s < b - 0.01; s += period) {
        const l = Math.min(period, b - s), uf = l / period;
        const A = pt(s, -0.006), B = pt(s + l, -0.006);
        out.walls.push({ ax: A.x, az: A.z, bx: B.x, bz: B.z, y0: 0, y1: y, nx: e.nx, nz: e.nz, uf, tint: t });
        out.flat.push({ ...pt(s + l / 2, K.top / 2), y: y + dy, l, w: K.top, rot: e.nx ? Math.PI / 2 : 0, tile: DECAL.KERB, tint: t, uf });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- geometry

/** Quad with corners in order, flipped if needed so its face points along (nx, ny, nz). */
function pushQuad(A, c, n, uv, t) {
  const [p0, p1, p2, p3] = c;
  const ex = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], ez = [p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]];
  const cx = ex[1] * ez[2] - ex[2] * ez[1], cy = ex[2] * ez[0] - ex[0] * ez[2], cz = ex[0] * ez[1] - ex[1] * ez[0];
  const order = cx * n[0] + cy * n[1] + cz * n[2] >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) {
    A.P.push(...c[k]); A.N.push(...n); A.U.push(...uv[k]); A.C.push(t, t, t);
  }
}

/**
 * One geometry for flat decals + kerb faces (position, normal, uv, colour; non-indexed).
 * @param {Array} flat  @param {Array} walls  @param {number} px tile pixels (atlas inset)
 */
export function decalGeometry(flat, walls, px) {
  const A = { P: [], N: [], U: [], C: [] };
  for (const d of flat) {
    const [u0, v0, u1, v1] = decalUV(d.tile, px);
    const ue = u0 + (u1 - u0) * (d.uf ?? 1), ve = v0 + (v1 - v0) * Math.min(1, d.vf ?? 1);
    const ca = Math.cos(d.rot), sa = Math.sin(d.rot);
    const hl = d.l / 2, hw = d.w / 2;
    // along = (cos, sin) on x/z; across = (-sin, cos)
    const corner = (a, b) => [d.x + ca * a - sa * b, d.y, d.z + sa * a + ca * b];
    pushQuad(A, [corner(-hl, -hw), corner(hl, -hw), corner(hl, hw), corner(-hl, hw)], [0, 1, 0],
      [[u0, v0], [ue, v0], [ue, ve], [u0, ve]], d.tint);
  }
  for (const w of walls) {
    const [u0, v0, u1, v1] = decalUV(DECAL.KERB, px);
    const ue = u0 + (u1 - u0) * w.uf;
    pushQuad(A, [[w.ax, w.y0, w.az], [w.bx, w.y0, w.bz], [w.bx, w.y1, w.bz], [w.ax, w.y1, w.az]], [w.nx, 0, w.nz],
      [[u0, v0], [ue, v0], [ue, v1], [u0, v1]], w.tint);
  }
  if (!A.P.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.U, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.C, 3));
  g.computeBoundingSphere();
  return g;
}

/** Axis-aligned box (no bottom face) into the arrays. */
function box(A, x0, y0, z0, x1, y1, z1, col) {
  const faces = [
    [[0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]],
    [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
    [[0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]],
    [[1, 0, 0], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]],
    [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]],
  ];
  for (const [n, c] of faces) {
    const ex = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], ez = [c[3][0] - c[0][0], c[3][1] - c[0][1], c[3][2] - c[0][2]];
    const d = (ex[1] * ez[2] - ex[2] * ez[1]) * n[0] + (ex[2] * ez[0] - ex[0] * ez[2]) * n[1] + (ex[0] * ez[1] - ex[1] * ez[0]) * n[2];
    for (const k of d >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { A.P.push(...c[k]); A.N.push(...n); A.C.push(col.r, col.g, col.b); }
  }
}

/**
 * Steel railings on the low bank walls (posts + rails; vertex colours for the prop material).
 * @param {Array} rails  from planPiece  @param {object} R data/ground.json → walkways.railing
 * @param {number} wallH  height of the stone wall under it  @param {number} inset  metres in from the edge
 */
export function railGeometry(rails, R, wallH, inset) {
  if (!rails.length) return null;
  const A = { P: [], N: [], C: [] };
  const steel = new THREE.Color(R.color), cap = new THREE.Color(R.capColor);
  const hp = R.post / 2, hr = R.rail / 2;
  const top = Math.max(...R.rails);
  for (const r of rails) {
    const ox = -r.nx * inset, oz = -r.nz * inset;               // centre line of the wall
    const ax = r.x0 + ox, az = r.z0 + oz, bx = r.x1 + ox, bz = r.z1 + oz;
    const n = Math.max(1, Math.ceil(r.len / R.postSpacing));
    for (let i = 0; i <= n; i++) {
      const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
      box(A, x - hp, r.y + wallH, z - hp, x + hp, r.y + top + hr, z + hp, steel);
    }
    for (const h of R.rails) {
      const col = h === top ? cap : steel;
      box(A, Math.min(ax, bx) - hr, r.y + h - hr, Math.min(az, bz) - hr, Math.max(ax, bx) + hr, r.y + h + hr, Math.max(az, bz) + hr, col);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.C, 3));
  g.computeBoundingSphere();
  return g;
}
