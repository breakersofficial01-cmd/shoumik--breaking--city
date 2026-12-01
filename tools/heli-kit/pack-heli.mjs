// Helicopter packer (Roadmap 2 S9) — a tool for Claude sessions, not part of the game.
// Turns the owner's helicopter OBJ files into small game GLBs (recipes: tools/heli-kit/helis.json):
//   - plain role materials (Paint, Glass, Dark, Metal, Interior, Red) the game repaints per type —
//     no textures, so the real military markings of the originals are gone
//   - three nodes: body, rotor (main rotor, spins round its y axis), tail (tail rotor, x axis)
//   - weapons / emblems / seats left out; metres, rotor axis at x = z = 0, lowest point at y = 0
// Then simplify (ratio = the recipe's "simplify") and compress:
//   gltf-transform simplify <out> <out> --ratio 0.35 --error 0.002   (utility; police 0.7)
//   node tools/compress-models.js --cli <node_modules/.bin/gltf-transform>
//
//   node tools/heli-kit/pack-heli.mjs --three <dir of three@0.170.0> --gt <dir of @gltf-transform/core>
//        --dir <folder with the OBJ files> --recipe utility|police
//
// The OBJ files are NOT in the repo (owner's downloads; see assets/CREDITS.md).

import fs from 'fs';
import path from 'path';
import { pathToFileURL, fileURLToPath } from 'url';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const threeDir = arg('three');
const gtDir = arg('gt');
const dir = arg('dir');
const name = arg('recipe');
const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/heli-kit/helis.json'), 'utf8'))[name];
if (!threeDir || !gtDir || !dir || !R) { console.log('usage: --three <dir> --gt <dir> --dir <obj folder> --recipe utility|police'); process.exit(1); }
const THREE = await import(pathToFileURL(path.join(threeDir, 'build/three.module.js')).href);
const BGU = await import(pathToFileURL(path.join(threeDir, 'examples/jsm/utils/BufferGeometryUtils.js')).href);
const gtPkg = JSON.parse(fs.readFileSync(path.join(gtDir, 'package.json'), 'utf8'));
const gtEntry = gtPkg.exports?.['.']?.import || gtPkg.exports?.['.']?.default || gtPkg.module || gtPkg.main;
const { Document, NodeIO } = await import(pathToFileURL(path.join(gtDir, typeof gtEntry === 'string' ? gtEntry : gtEntry.default)).href);

const COLORS = { Paint: [0.8, 0.8, 0.82], Glass: [0.1, 0.16, 0.22], Dark: [0.1, 0.1, 0.11], Metal: [0.55, 0.57, 0.6], Interior: [0.32, 0.34, 0.3], Red: [0.8, 0.05, 0.05] };

/** OBJ → { V: [[x,y,z]], F: [{ v: [i,j,k], mat }] } (polygons fanned into triangles). */
function readObj(file) {
  const V = [], F = [];
  let mat = null;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim().split(/\s+/);
    if (t[0] === 'v') V.push([+t[1], +t[2], +t[3]]);
    else if (t[0] === 'usemtl') mat = t[1];
    else if (t[0] === 'f') {
      const idx = t.slice(1).map((s) => { const k = parseInt(s.split('/')[0], 10); return k < 0 ? V.length + k : k - 1; });
      for (let i = 1; i + 1 < idx.length; i++) F.push({ v: [idx[0], idx[i], idx[i + 1]], mat });
    }
  }
  return { V, F };
}

/** Connected pieces (shared vertex index or identical position) → array of face-index lists. */
function pieces({ V, F }) {
  const p = V.map((_, i) => i);
  const find = (a) => { while (p[a] !== a) { p[a] = p[p[a]]; a = p[a]; } return a; };
  const seen = new Map();
  V.forEach((v, i) => { const k = v.map((x) => x.toFixed(4)).join(','); if (seen.has(k)) p[find(i)] = find(seen.get(k)); else seen.set(k, i); });
  for (const f of F) for (const v of f.v) p[find(v)] = find(f.v[0]);
  const out = new Map();
  F.forEach((f, i) => { const r = find(f.v[0]); if (!out.has(r)) out.set(r, []); out.get(r).push(i); });
  return [...out.values()];
}

// A rotor piece is a long blade or a small part right on the rotor axis (not a body part at the same height).
const isRotor = (bb) => {
  const near = R.split.rotorNear;
  if (!near) return true;
  const span = Math.max(bb[3] - bb[0], bb[5] - bb[2]);
  const d = Math.hypot((bb[0] + bb[3]) / 2 - R.rotorAxis[0], (bb[2] + bb[5]) / 2 - R.rotorAxis[1]);
  return span > near.minSpan || d < near.hubRadius;
};
const inBox = (b, bb) => bb[0] >= b[0] && bb[1] >= b[1] && bb[2] >= b[2] && bb[3] <= b[3] && bb[4] <= b[4] && bb[5] <= b[5];

// parts.body / rotor / tail → role → flat list of triangle corners (OBJ units)
const parts = { body: {}, rotor: {}, tail: {} };
const push = (part, role, pts) => { (parts[part][role] ||= []).push(...pts); };
let minY = Infinity, dropped = 0;
for (const [file, part] of Object.entries(R.files)) {
  const obj = readObj(path.join(dir, file));
  if (part !== 'split') {
    for (const f of obj.F) {
      if (R.drop?.includes(f.mat)) { dropped++; continue; }
      const role = part === 'body' ? (file === 'grass.obj' ? 'Glass' : R.roles?.[f.mat] || R.default) : (R.roles?.[f.mat] || 'Dark');
      push(part, role, f.v.map((i) => obj.V[i]));
    }
    continue;
  }
  for (const faces of pieces(obj)) {
    const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const fi of faces) for (const i of obj.F[fi].v) for (let a = 0; a < 3; a++) { bb[a] = Math.min(bb[a], obj.V[i][a]); bb[a + 3] = Math.max(bb[a + 3], obj.V[i][a]); }
    let target = 'body';
    for (const rule of ['drop', 'tail', 'rotor']) if ((R.split[rule] || []).some((b) => inBox(b, bb)) && (rule !== 'rotor' || isRotor(bb))) { target = rule; break; }
    if (target === 'drop') { dropped += faces.length; continue; }
    const role = target === 'body' ? (faces.length < (R.smallDark || 0) ? 'Dark' : R.default) : 'Dark';
    for (const fi of faces) push(target, role, obj.F[fi].v.map((i) => obj.V[i]));
  }
}
for (const roles of Object.values(parts)) for (const pts of Object.values(roles)) for (const p of pts) minY = Math.min(minY, p[1]);

// Into metres: rotor axis at x = z = 0, the lowest point at y = 0.
const [ax, az] = R.rotorAxis;
const toM = (p) => [(p[0] - ax) * R.scale, (p[1] - minY) * R.scale, (p[2] - az) * R.scale];
const pivots = { body: [0, 0, 0], rotor: [0, 0, 0], tail: toM(R.tailAxis) };
{
  let sy = 0, n = 0;
  for (const pts of Object.values(parts.rotor)) for (const p of pts) { sy += toM(p)[1]; n++; }
  pivots.rotor = [0, n ? sy / n : 0, 0];
}

const doc = new Document();
const buffer = doc.createBuffer();
const mats = {};
const material = (role) => (mats[role] ||= doc.createMaterial(role).setBaseColorFactor([...COLORS[role], 1]).setRoughnessFactor(role === 'Glass' ? 0.1 : 0.55).setMetallicFactor(role === 'Glass' || role === 'Metal' ? 0.5 : 0.2));
const scene = doc.createScene('helicopter');
let tris = 0;
for (const [part, roles] of Object.entries(parts)) {
  const mesh = doc.createMesh(part);
  const pv = pivots[part];
  for (const [role, pts] of Object.entries(roles)) {
    const pos = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => { const m = toM(p); pos[i * 3] = m[0] - pv[0]; pos[i * 3 + 1] = m[1] - pv[1]; pos[i * 3 + 2] = m[2] - pv[2]; });
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo = BGU.toCreasedNormals(geo, Math.PI / 4.5);
    geo = BGU.mergeVertices(geo, 1e-4);
    tris += geo.index.count / 3;
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(geo.attributes.position.array)).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(geo.attributes.normal.array)).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(geo.index.array)).setBuffer(buffer))
      .setMaterial(material(role));
    mesh.addPrimitive(prim);
  }
  scene.addChild(doc.createNode(part).setMesh(mesh).setTranslation(pv));
}
const out = path.join(ROOT, R.out);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, await new NodeIO().writeBinary(doc));
const size = (k) => Object.values(parts[k]).reduce((s, a) => s + a.length / 3, 0);
console.log(`${R.out}: ${Math.round(tris)} triangles (body ${size('body')}, rotor ${size('rotor')}, tail ${size('tail')}; ${dropped} dropped), pivots rotor ${pivots.rotor.map((x) => x.toFixed(2))} tail ${pivots.tail.map((x) => x.toFixed(2))}, ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
