// Real 3D vehicle bodies (GLB through the asset registry), used instead of the code-built
// bodies on the quality levels in data/vehicles.json → realModels.useOn.
//
// A type opts in with  types.<id>.model = {
//   assets: ["model.vehicle.normalCar1", ...]   one is picked per paint colour (variety)
//   up: "z"            the file is Z-up (default "y")
//   noseAt: "-z"       force the nose direction (default: found from the 'Headlights' material);
//                      or per asset: { "model.vehicle.classicSedan": "-z" }
//   paint: ["White"]   materials painted with the vehicle's paint colour
//   second: ["Bottom"] materials painted with its second colour (falls back to paint)
//   colors: { "Windows": "glass", "Red": "#d0202a" }   palette key or hex, per material
// }
// The body is merged into ONE geometry with vertex colours (same draw cost and material as the
// code-built bodies). Textured models (2026-12-02, model.textured = true, packed by
// tools/car-kit/pack-textured.js: meshes Body / Paint / Wheel sharing one atlas) keep their texture
// instead: Body keeps its UVs and colours, Paint gets the vehicle's paint colour, and the entry
// carries its own material (one per model file, so still one draw call per vehicle). The model's own wheels are dropped: their positions become the wheel
// layout, and the fleet draws its usual spinning wheels there. The body is scaled uniformly so
// its length and width match types.<id>.size (physics keeps using the type's numbers).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { recolorKey, recolorMap, setRecolorConfig } from './recolor.js';

const WHEEL = /wheel/i;
const WHITE = new THREE.Color(1, 1, 1);
const WHEEL_GAP = 0.02; // metres: wheel pieces closer than this along the car are one wheel

/** Load every model the active quality level needs. @returns {Promise<Map<string, THREE.Object3D[]>>} */
export async function loadVehicleModels(game, cfg) {
  const out = new Map();
  const R = cfg.realModels;
  const everywhere = R?.useOn?.includes(game.qualityName);
  setRecolorConfig(R?.recolor);
  const jobs = [];
  for (const [typeId, T] of Object.entries(cfg.types)) {
    // A type's own model.useOn (2026-12-04: the tank, on every quality) beats realModels.useOn.
    if (!(T.model?.useOn ? T.model.useOn.includes(game.qualityName) : everywhere)) continue;
    const ids = (T.model?.assets || []).filter((id) => game.assets.url(id));
    if (!ids.length) continue;
    // model.turret.asset (the tank): loaded with the hull, kept as '<type>#turret'.
    const tid = T.model.turret?.asset;
    if (tid && game.assets.url(tid)) jobs.push(game.assets.load(tid).then((m) => out.set(`${typeId}#turret`, [m]), () => null));
    // Remember which asset each template is (model.recolor is set per asset id).
    jobs.push(game.assets.loadMany(ids).then((models) => {
      models.forEach((m, i) => { if (m) m.userData.assetId = ids[i]; });
      out.set(typeId, models);
    }, () => null));
  }
  await Promise.all(jobs);
  return out;
}

/** Colour for one material of the model. */
function materialColor(m, M, palette, paint, second, out) {
  const n = m.name || '';
  if (M.paint?.includes(n)) return out.set(paint);
  if (M.second?.includes(n)) return out.set(second || paint);
  const c = M.colors?.[n];
  if (c) return out.set(palette[c] || c);
  return m.color ? out.copy(m.color) : out.set('#888888');
}

/**
 * Same rotate / scale / move steps for body, wheels and headlight points:
 * up axis fix, length along z, nose towards +z (from the headlights, or M.noseAt), then fit the
 * type's size: width and length exactly, height by the average of the two (keeps the shape).
 */
function orient(geos, M, T, head) {
  const list = [...geos, head].filter(Boolean);
  const apply = (fn) => list.forEach(fn);
  const bounds = () => {
    const box = new THREE.Box3();
    geos.forEach((g) => { if (g) { g.computeBoundingBox(); box.union(g.boundingBox); } });
    return box;
  };
  if (M.up === 'z') apply((g) => g.rotateX(-Math.PI / 2));
  let size = bounds().getSize(new THREE.Vector3());
  if (size.x > size.z) apply((g) => g.rotateY(Math.PI / 2));
  if (M.noseAt === '-z') apply((g) => g.rotateY(Math.PI));
  else if (!M.noseAt && head) {
    head.computeBoundingBox();
    const c = bounds().getCenter(new THREE.Vector3());
    if (head.boundingBox.getCenter(new THREE.Vector3()).z < c.z) apply((g) => g.rotateY(Math.PI));
  }
  const box = bounds();
  size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const kx = T.size[1] / size.x, kz = T.size[0] / size.z, ky = (kx + kz) / 2;
  apply((g) => { g.translate(-c.x, -box.min.y, -c.z); g.scale(kx, ky, kz); });
}

/**
 * Wheels from the model's wheel geometry (already in game metres, non-indexed triangles).
 * 2026-12-05 fix: the old version cut each side at every small gap between vertices, which
 * sliced low-poly tyres into 3-5 thin "wheels" (muscle car / supercar got 20, the SUV 12:
 * stacked, too-small tyres that made the car look sunk into the road). Now:
 *  1. triangles that share a corner are one piece (union-find on rounded positions);
 *  2. pieces are split by side (x sign; a two-wheeler has one column);
 *  3. pieces on a side whose length ranges overlap are one wheel (tyre + rim + nuts, dual tyres).
 * So a truck with two rear axles still gets two wheels per side (their tyres do not overlap).
 */
function wheelsFrom(geo, T) {
  if (!geo) return null;
  const p = geo.attributes.position;
  const one = T.wheel.layout === '2';
  // 1. Connected pieces.
  const parent = new Int32Array(p.count).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const seen = new Map(); // rounded position -> first vertex there
  const q = (n) => Math.round(n * 1000); // 1 mm
  for (let i = 0; i < p.count; i++) {
    const key = `${q(p.getX(i))},${q(p.getY(i))},${q(p.getZ(i))}`;
    const first = seen.get(key);
    if (first === undefined) seen.set(key, i); else join(i, first);
    if (i % 3) join(i, i - 1); // the corners of one triangle
  }
  const pieces = new Map();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const root = find(i);
    if (!pieces.has(root)) pieces.set(root, new THREE.Box3());
    pieces.get(root).expandByPoint(v.fromBufferAttribute(p, i));
  }
  // 2. By side.
  const sides = new Map();
  for (const box of pieces.values()) {
    const cx = (box.min.x + box.max.x) / 2, key = one ? 'c' : cx >= 0 ? 'r' : 'l';
    if (!sides.has(key)) sides.set(key, []);
    sides.get(key).push(box);
  }
  // 3. Merge pieces whose length ranges overlap.
  const wheels = [];
  for (const list of sides.values()) {
    list.sort((a, b) => a.min.z - b.min.z);
    const groups = [];
    for (const box of list) {
      const last = groups[groups.length - 1];
      if (last && box.min.z <= last.max.z + WHEEL_GAP) last.union(box);
      else groups.push(box.clone());
    }
    for (const box of groups) {
      const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
      const r = Math.max(s.y, s.z) / 2; // a wheel is round: the bigger of its height / length
      if (r >= 0.05) wheels.push({ x: one ? 0 : c.x, y: r, z: c.z, r, w: Math.max(0.08, s.x), front: c.z > 0 });
    }
  }
  // Fall back to the type's layout if the model's wheels could not be read.
  return wheels.length >= 2 ? wheels : null;
}

const texMaterials = new WeakMap(); // model template -> Map(paint or '' -> its textured material)

/** Textured model (see the header): geometry with uv + colour, the model's own material. */
function buildTextured(template, T, paint) {
  const body = [], wheel = [];
  const pc = new THREE.Color(paint);
  let map = null;
  template.updateMatrixWorld(true);
  template.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', g.attributes.position);
    if (WHEEL.test(o.name)) { wheel.push(clean); return; }
    map ||= o.material.map || null;
    const n = g.attributes.position.count;
    clean.setAttribute('normal', g.attributes.normal);
    clean.setAttribute('uv', g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const col = new Float32Array(n * 3);
    const src = g.attributes.color;
    for (let i = 0; i < n; i++) {
      if (o.name === 'Paint' || !src) (o.name === 'Paint' ? pc : WHITE).toArray(col, i * 3);
      else { col[i * 3] = src.getX(i); col[i * 3 + 1] = src.getY(i); col[i * 3 + 2] = src.getZ(i); }
    }
    clean.setAttribute('color', new THREE.BufferAttribute(col, 3));
    body.push(clean);
  });
  const geometry = mergeGeometries(body, false);
  const wheelGeo = wheel.length ? mergeGeometries(wheel, false) : null;
  // noseAt may be per asset: { "model.vehicle.classicSedan": "-z" } (types mixing models).
  const nose = T.model.noseAt;
  const noseAt = nose && typeof nose === 'object' ? nose[template.userData.assetId] : nose;
  orient([geometry, wheelGeo], { ...T.model, noseAt }, T, null);
  geometry.normalizeNormals(); // the size fit scales x / y / z a little differently
  // No 'Wheel' mesh = the model keeps its own wheels in the body (the owner's rickshaw / CNG
  // scans, bicycles, the Humvee): the fleet draws no extra spinning wheels for it.
  const wheels = wheelGeo ? wheelsFrom(wheelGeo, T) : [];
  wheelGeo?.dispose();
  // A baked-texture car can still change colour: recolour.js repaints the body colour of its
  // texture (one material per model + colour). Others share one material per model file.
  const key = recolorKey(template, T.model);
  const cacheKey = key ? paint : '';
  let mats = texMaterials.get(template);
  if (!mats) texMaterials.set(template, (mats = new Map()));
  let material = mats.get(cacheKey);
  if (!material) {
    material = new THREE.MeshLambertMaterial({ map: key ? recolorMap(map, key, paint) : map, vertexColors: true });
    mats.set(cacheKey, material);
  }
  return { geometry, wheels, triangles: geometry.attributes.position.count / 3, material };
}


/**
 * Body geometry + wheel layout for one vehicle from a loaded model template.
 * @returns {{geometry:THREE.BufferGeometry, wheels:Array|null, triangles:number, material?:THREE.Material}}
 */
export function buildRealVehicle(template, T, palette, paint, second) {
  const M = T.model;
  if (M.textured) return buildTextured(template, T, paint);
  const body = [], wheel = [], head = [];
  const col = new THREE.Color();
  template.updateMatrixWorld(true);
  template.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', g.attributes.position);
    if (WHEEL.test(o.name)) { wheel.push(clean); return; }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (const gr of groups) {
      const m = mats[gr.materialIndex] || mats[0];
      materialColor(m, M, palette, paint, second, col);
      for (let i = gr.start; i < gr.start + gr.count; i++) col.toArray(colors, i * 3);
      if (/headlight/i.test(m.name || '')) {
        const pts = new THREE.BufferGeometry();
        pts.setAttribute('position', new THREE.BufferAttribute(g.attributes.position.array.slice(gr.start * 3, (gr.start + gr.count) * 3), 3));
        head.push(pts);
      }
    }
    clean.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    body.push(clean);
  });
  const geometry = mergeGeometries(body, false);
  const wheelGeo = wheel.length ? mergeGeometries(wheel, false) : null;
  const headGeo = head.length ? mergeGeometries(head, false) : null;
  orient([geometry, wheelGeo], M, T, headGeo);
  headGeo?.dispose();
  geometry.computeVertexNormals();
  const wheels = wheelsFrom(wheelGeo, T);
  wheelGeo?.dispose();
  return { geometry, wheels, triangles: geometry.attributes.position.count / 3 };
}
