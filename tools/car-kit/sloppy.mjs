// Strong mesh reduction for very dense scanned models (2026-12-03). For Claude sessions, not the game.
// Used by ./pack-textured.js when a recipe has "sloppy": true (the owner's rickshaw, CNG and bicycle
// are 3D scans with ~2 million triangles and a UV seam almost everywhere, so the normal
// `gltf-transform simplify` cannot merge anything). meshoptimizer simplify with the Permissive flag collapses across the
// seams down to a target number of triangles; the texture still mostly lines up because every
// kept corner keeps its own UV.
//
//   node tools/car-kit/sloppy.mjs <modules dir> <in.glb> <out.glb> <target triangles>
// <modules dir> = the node_modules folder that holds @gltf-transform/* and meshoptimizer.

import path from 'path';
import { pathToFileURL } from 'url';

const [mods, input, output, target] = process.argv.slice(2);
const load = (name, file) => import(pathToFileURL(path.join(mods, name, file)).href);
const { NodeIO } = await load('@gltf-transform/core', 'dist/index.js');
const { compactPrimitive, prune } = await load('@gltf-transform/functions', 'dist/index.js');
const { MeshoptSimplifier } = await load('meshoptimizer', 'index.js');
await MeshoptSimplifier.ready;

const io = new NodeIO();
const doc = await io.read(input);
const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
const total = prims.reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
let kept = 0;
for (const p of prims) {
  const pos = p.getAttribute('POSITION');
  let idx = p.getIndices();
  const count = idx ? idx.getCount() : pos.getCount();
  const indices = new Uint32Array(count);
  for (let i = 0; i < count; i++) indices[i] = idx ? idx.getScalar(i) : i;
  // Every primitive keeps the same share of its triangles.
  const want = Math.max(3, Math.floor((count * Number(target)) / (total * 3)) * 3);
  // 'Permissive' lets edges collapse across UV seams (a scan has seams everywhere) while the
  // corners keep their own UVs. Only if that cannot reach the target, fall back to simplifySloppy
  // (only with SLOPPY_FALLBACK=1: it smears the scan textures badly).
  const P = new Float32Array(pos.getArray());
  let [out] = MeshoptSimplifier.simplify(indices, P, 3, want, 0.05, ['Permissive', 'Prune']);
  if (out.length > want * 1.5 && process.env.SLOPPY_FALLBACK) [out] = MeshoptSimplifier.simplifySloppy(indices, P, 3, null, want, 1);
  if (!idx) { idx = doc.createAccessor().setType('SCALAR').setBuffer(pos.getBuffer()); p.setIndices(idx); }
  idx.setArray(out);
  compactPrimitive(p);
  kept += out.length / 3;
}
await doc.transform(prune());
await io.write(output, doc);
console.log(`sloppy: ${Math.round(total)} → ${kept} triangles`);
