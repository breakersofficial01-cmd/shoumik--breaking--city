// Which kit model a building gets, and how it is stretched onto the footprint (Roadmap 2 G2).
//
//   readPack(scene, packId)  → Map(model name → entry)   (once per downloaded pack)
//   choose(b, district, D, sets, lib, fit) → { entry, rot, sx, sy, sz } | null
//   bakeBuilding(out, choice, b, baseY, tints)  appends the placed model to the chunk buffers
//
// A packed model (tools/building-kit/pack-buildings.js) is centred on its measured WALL box at
// ground-floor height and stands on y = 0, front door towards +z. Here it is turned so the front
// faces the building's street side, then scaled so the wall box covers the footprint exactly
// (walls on the collision box: S11 doors and the camera stay right) and the flat roof lands at
// the building height b.h (roof tanks, billboards and helipads keep working).
// Everything is a fixed hash of the building: no Rng calls, the city never changes.

import { hashInts } from '../../core/rng.js';
import { SIDE } from '../blockgen.js';

/** Fixed 0..1 number per building + purpose. */
export const h01 = (seed, a, b = 0) => (hashInts(seed, a, b) % 100000) / 100000;

/** Connected groups of triangles (window panes) → one random number per vertex (0..1). */
function windowIslands(geo) {
  const n = geo.attributes.position.count;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const idx = geo.index.array;
  for (let t = 0; t < idx.length; t += 3) {
    const a = find(idx[t]), b = find(idx[t + 1]), c = find(idx[t + 2]);
    parent[b] = a; parent[c] = a;
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (hashInts(find(i), 4243, 17) % 1000) / 1000;
  return out;
}

/** Read one downloaded pack: child meshes '<name>', '<name>__wall', '<name>__glass'. */
export function readPack(scene, packId) {
  const lib = new Map();
  scene.updateMatrixWorld(true);
  const parts = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const [name, part = 'body'] = o.name.split('__'); // GLTFLoader drops dots from names: '__' survives
    // Bake the node transform: meshopt quantisation keeps its scale / offset there.
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    if (!parts.has(name)) parts.set(name, {});
    parts.get(name)[part] = g;
    if (o.userData?.wall) parts.get(name).info = o.userData;
  });
  for (const [name, p] of parts) {
    const info = p.info;
    if (!info) continue;
    const [x0, x1, z0, z1] = info.wall;
    let tris = 0;
    for (const k of ['body', 'wall', 'glass']) if (p[k]) tris += p[k].index.count / 3;
    lib.set(name, {
      name, pack: packId, w: x1 - x0, d: z1 - z0, h: info.h, roofY: info.roofY, flat: !!info.flat,
      // free roof points, as offsets from the centre in kit units
      spots: (info.spots || []).map(([u, v]) => [x0 + (x1 - x0) * u, z0 + (z1 - z0) * v]),
      body: p.body || null, wall: p.wall || null, glass: p.glass || null,
      win: p.glass ? windowIslands(p.glass) : null, tris,
    });
  }
  return lib;
}

/** The street side the front door faces: S, N, E, W (first one set), rotation about y. */
export function frontOf(b) {
  if (b.front & SIDE.S) return 0;
  if (b.front & SIDE.N) return Math.PI;
  if (b.front & SIDE.E) return Math.PI / 2;
  if (b.front & SIDE.W) return -Math.PI / 2;
  return 0;
}

/** How a model fits a footprint: scales + a badness score (null = does not fit). */
function fitOf(entry, b, rot, fit) {
  const W = b.x1 - b.x0, D = b.z1 - b.z0;
  const turned = Math.abs(Math.sin(rot)) > 0.5;           // model x runs along world z
  const sx = (turned ? D : W) / entry.w;
  const sz = (turned ? W : D) / entry.d;
  const sy = b.h / (entry.flat ? entry.roofY : entry.h);
  const flatScale = Math.sqrt(sx * sz);
  const stretch = sy / flatScale;
  const squash = Math.max(sx, sz) / Math.min(sx, sz);
  if (stretch > fit.maxStretch || stretch < 1 / fit.maxStretch || squash > fit.maxSquash) return null;
  return { sx, sy, sz, score: Math.abs(Math.log(stretch)) + 0.6 * Math.log(squash) };
}

/**
 * Choose a kit model for one building, or null (= stays code-built).
 * @param {object} b         building spec
 * @param {object} D         data/kitBuildings.json → districts.<id>
 * @param {object} sets      data/kitBuildings.json → sets
 * @param {Map<string, Map<string, object>>} libs  pack id → readPack() result (loaded packs only)
 * @param {object} fit       data/kitBuildings.json → fit
 */
export function choose(b, D, sets, libs, fit) {
  if (b.floors < D.minFloors || b.floors > D.maxFloors) return null;
  if (h01(b.seed, 701) >= D.share) return null;
  const rot = frontOf(b);
  // Sets in a fixed per-building order: the weighted pick first, then the others by weight.
  const names = Object.keys(D.sets).filter((s) => sets[s] && libs.has(sets[s].pack));
  if (!names.length) return null;
  let total = 0;
  for (const s of names) total += D.sets[s];
  let t = h01(b.seed, 703) * total;
  let first = names[0];
  for (const s of names) { if ((t -= D.sets[s]) < 0) { first = s; break; } }
  const order = [first, ...names.filter((s) => s !== first).sort((a, c) => D.sets[c] - D.sets[a])];
  for (const s of order) {
    const lib = libs.get(sets[s].pack);
    const ok = [];
    for (const m of sets[s].models) {
      const entry = lib.get(m);
      if (!entry) continue;
      // Pitched roofs only on low buildings (a tall house looks wrong).
      if (!entry.flat && b.floors > 3) continue;
      const f = fitOf(entry, b, rot, fit);
      if (f) ok.push({ entry, rot, ...f });
    }
    if (!ok.length) continue;
    ok.sort((a, c) => a.score - c.score);
    const best = ok.slice(0, 3);
    return best[hashInts(b.seed, 707) % best.length];
  }
  return null;
}

/**
 * Append one placed model to growing chunk buffers.
 * @param {{solid: object, glass: object}} out  buffers { P:[], N:[], C:[], I:[], L?:[] }
 * @param {object} c       choose() result
 * @param {object} b       building
 * @param {number} baseY   ground height under it
 * @param {{wall:{r,g,b}, glass:{r,g,b}, litShare:number}} tint
 */
export function bakeBuilding(out, c, b, baseY, tint) {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  const cos = Math.cos(c.rot), sin = Math.sin(c.rot);
  const { sx, sy, sz } = c;
  const put = (buf, geo, colour, win) => {
    if (!geo) return;
    const pos = geo.attributes.position, nor = geo.attributes.normal, cl = geo.attributes.color;
    const base = buf.P.length / 3;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) * sx, y = pos.getY(i) * sy, z = pos.getZ(i) * sz;
      buf.P.push(cx + x * cos + z * sin, baseY + y, cz - x * sin + z * cos);
      // Normals under a non-uniform scale: divide by the scale, normalise, then turn.
      let nx = nor.getX(i) / sx, ny = nor.getY(i) / sy, nz = nor.getZ(i) / sz;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      buf.N.push(nx * cos + nz * sin, ny, -nx * sin + nz * cos);
      const r = cl ? cl.getX(i) : 1, g = cl ? cl.getY(i) : 1, bl = cl ? cl.getZ(i) : 1;
      if (colour) buf.C.push(r * colour.r, g * colour.g, bl * colour.b); else buf.C.push(r, g, bl);
      if (buf.L) buf.L.push(win ? (h01(b.seed, Math.floor(win[i] * 1000), 709) < tint.litShare ? 1 : 0) : 0);
    }
    const idx = geo.index.array;
    for (let k = 0; k < idx.length; k++) buf.I.push(base + idx[k]);
  };
  put(out.solid, c.entry.body, null);
  put(out.solid, c.entry.wall, tint.wall);
  put(out.glass, c.entry.glass, tint.glass, c.entry.win);
  return c.entry.tris;
}

/** Free roof points of a placed model in world x/z (for the rooftop details). */
export function roofSpots(c, b) {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  const cos = Math.cos(c.rot), sin = Math.sin(c.rot);
  return c.entry.spots.map(([u, v]) => {
    const x = u * c.sx, z = v * c.sz;
    return [cx + x * cos + z * sin, cz - x * sin + z * cos];
  });
}
