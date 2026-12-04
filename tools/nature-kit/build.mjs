// Nature kit (2026-12-04): packs the owner's tree and animal packs (Google Drive → Trees, Animals)
// into the two small GLBs the game streams:
//   assets/nature/trees.glb    – one node per tree kind (data/world.json → props.tree.models)
//   assets/animals/animals.glb – one node per animal kind (data/animals.json → kinds)
// (tools/street-kit/pack-props.js bakes Kenney palettes into vertex colours; these packs have
// real textures and alpha-cut leaves, so they need this packer instead.)
// Every kind becomes ONE mesh (one primitive per material) baked to a common frame:
//   standing on y = 0, centred on x = z = 0 (trees: on the trunk), exactly 1 unit tall,
//   animals facing +z (the recipe's `yaw` turns them). The game scales by the real height.
// Big source meshes are simplified (recipe `ratio` = share of triangles kept), textures are
// shrunk to the recipe's `maxTexture` (webp), then everything is meshopt-compressed like the
// rest of assets/ (tools/compress-models.js).
//
// Run (the packs stay OUTSIDE the repo; only the small results are committed):
//   npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 \
//         meshoptimizer sharp draco3dgltf            (once, in a scratch folder)
//   node tools/nature-kit/build.mjs --modules <scratch>/node_modules --recipe trees \
//        --src rally=<gravel_rally_tree_pack.glb> --src maple=<maple_tree.glb> ...
//   (the source keys a recipe needs are its kinds' "src" values)

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { createRequire } from 'module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const srcArgs = {};
argv.forEach((a, i) => { if (a === '--src') { const [k, ...v] = argv[i + 1].split('='); srcArgs[k] = v.join('='); } });

// Packages live in a scratch folder (--modules), not in the repo.
const mods = path.resolve(arg('modules', path.join(HERE, 'node_modules')));
const req = createRequire(path.join(mods, 'x.js'));
const load = (name) => import(pathToFileURL(req.resolve(name)).href);
const { NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const F = await load('@gltf-transform/functions');
const { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } = await load('meshoptimizer');
const sharp = (await load('sharp')).default;
const draco3d = (await load('draco3dgltf')).default;

const recipe = JSON.parse(fs.readFileSync(path.join(HERE, `${arg('recipe', 'trees')}.json`), 'utf8'));
const out = path.resolve(ROOT, arg('out', recipe.out));
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder,
});

/** Column-major 4x4 helpers (glTF order). */
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const scaleM = (s) => [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1];
const moveM = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const yawM = (deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const pitchM = (deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };

function tris(prims) {
  return prims.reduce((t, p) => t + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0);
}

/** Bounds of the primitives and all their points (for the trunk centre). */
function extent(prims) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], pts = [];
  const v = [0, 0, 0];
  for (const p of prims) {
    const a = p.getAttribute('POSITION');
    for (let i = 0; i < a.getCount(); i++) {
      a.getElement(i, v);
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
      pts.push(v[0], v[1], v[2]);
    }
  }
  return { min, max, pts };
}

/** Copy one kind's subtree out as fresh primitives in world space (sources stay untouched). */
function bake(doc, node, skip) {
  const prims = [];
  node.traverse((n) => {
    const mesh = n.getMesh();
    if (!mesh || skip.some((s) => n.getName().includes(s))) return;
    const m = n.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      if (p.getMode() !== 4) continue; // triangles only
      if (skip.some((s) => (p.getMaterial()?.getName() || '').includes(s))) continue;
      const c = doc.createPrimitive().setMaterial(p.getMaterial()).setMode(4);
      for (const sem of ['POSITION', 'NORMAL', 'TEXCOORD_0', 'COLOR_0']) {
        const a = p.getAttribute(sem);
        if (a) c.setAttribute(sem, a.clone());
      }
      if (p.getIndices()) c.setIndices(p.getIndices().clone());
      F.transformPrimitive(c, m);
      prims.push(c);
    }
  });
  return prims;
}

/**
 * Phone budget for leaves (2026-12-04: the rally trees are 3-7k triangles, mostly leaf cards):
 * keep `keep` of the separate leaf cards / leaves (a fixed pick, so builds are repeatable) and
 * grow each kept one about its own centre so the crown stays as full. Bark is simplified apart.
 */
function thinCards(prim, keep) {
  const pos = prim.getAttribute('POSITION');
  const idx = prim.getIndices();
  if (!idx || keep >= 1) return;
  const n = pos.getCount();
  // Union-find over vertices joined by a triangle = one card / one leaf.
  const parent = Int32Array.from({ length: n }, (_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const ia = idx.getArray();
  for (let t = 0; t < ia.length; t += 3) {
    const a = find(ia[t]), b = find(ia[t + 1]), c = find(ia[t + 2]);
    parent[b] = a; parent[find(c)] = a;
  }
  const comps = new Map();
  for (let t = 0; t < ia.length; t += 3) {
    const r = find(ia[t]);
    if (!comps.has(r)) comps.set(r, []);
    comps.get(r).push(t);
  }
  const grow = Math.min(1.7, 1 / Math.sqrt(keep));
  const out = [];
  const v = [0, 0, 0];
  let k = 0;
  for (const tris of comps.values()) {
    // Keep a fixed, even spread of the cards (golden-ratio sequence).
    const pick = ((k++ * 0.618034) % 1) < keep;
    if (!pick) continue;
    const verts = new Set();
    for (const t of tris) { verts.add(ia[t]); verts.add(ia[t + 1]); verts.add(ia[t + 2]); out.push(ia[t], ia[t + 1], ia[t + 2]); }
    const c = [0, 0, 0];
    for (const i of verts) { pos.getElement(i, v); c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; }
    c.forEach((_, j) => { c[j] /= verts.size; });
    for (const i of verts) { pos.getElement(i, v); pos.setElement(i, [c[0] + (v[0] - c[0]) * grow, c[1] + (v[1] - c[1]) * grow, c[2] + (v[2] - c[2]) * grow]); }
  }
  idx.setArray(new Uint32Array(out));
  F.compactPrimitive(prim);
}

async function packSource(key, kinds) {
  const file = srcArgs[key];
  if (!file) throw new Error(`missing --src ${key}=<file>`);
  console.log(`reading ${key}: ${file}`);
  const doc = await io.read(file);
  const root = doc.getRoot();
  const scene = doc.createScene('kit');
  const byName = new Map();
  for (const n of root.listNodes()) if (!byName.has(n.getName())) byName.set(n.getName(), n);
  for (const k of kinds) {
    const node = byName.get(k.node);
    if (!node) throw new Error(`${key}: no node "${k.node}"`);
    let prims = bake(doc, node, k.skip || []);
    // Pre-turn (yaw / pitch) so the kind faces +z and stands up.
    let pre = yawM(k.yaw || 0);
    if (k.pitch) pre = mul(pre, pitchM(k.pitch));
    prims.forEach((p) => F.transformPrimitive(p, pre));
    // One primitive per material.
    const byMat = new Map();
    for (const p of prims) {
      const m = p.getMaterial();
      if (!byMat.has(m)) byMat.set(m, []);
      byMat.get(m).push(p);
    }
    prims = [...byMat.values()].map((list) => (list.length > 1 ? F.joinPrimitives(list) : list[0]));
    const before = tris(prims);
    // Normalise: base at y = 0, 1 unit tall, centred (trees: on the trunk = the lowest points).
    const { min, max, pts } = extent(prims);
    const h = max[1] - min[1];
    let cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
    if (recipe.centre === 'trunk') {
      let sx = 0, sz = 0, n = 0;
      for (let i = 0; i < pts.length; i += 3) if (pts[i + 1] < min[1] + h * 0.04) { sx += pts[i]; sz += pts[i + 2]; n++; }
      if (n) { cx = sx / n; cz = sz / n; }
    }
    const norm = mul(scaleM(1 / h), moveM(-cx, -min[1], -cz));
    prims.forEach((p) => F.transformPrimitive(p, norm));
    // Leaves: thin the cards (recipe / kind `leafKeep`); everything else: simplify (weld first so
    // the simplifier sees connected surfaces). `ratio` = share kept of the simplified parts.
    const isLeaf = (p) => p.getMaterial()?.getAlphaMode() === 'MASK' || (recipe.alphaMaterials || []).some((s) => (p.getMaterial()?.getName() || '').includes(s));
    const leafKeep = k.leafKeep ?? recipe.leafKeep ?? 1;
    const ratio = k.ratio ?? recipe.ratio ?? 1;
    for (const p of prims) {
      if (leafKeep < 1 && isLeaf(p)) { thinCards(p, leafKeep); continue; }
      if (ratio < 1 && (k.sloppy ?? recipe.sloppy)) {
        // Sloppy simplify ignores texture seams (the palm's fronds are all seams, so the normal
        // simplifier could not go below ~45 %); fine for models seen at street distance.
        const idx = p.getIndices();
        const pos = p.getAttribute('POSITION');
        const P3 = new Float32Array(pos.getCount() * 3);
        const v = [0, 0, 0];
        for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); P3.set(v, i * 3); }
        const target = Math.floor((idx.getCount() * ratio) / 3) * 3;
        const [out] = MeshoptSimplifier.simplifySloppy(new Uint32Array(idx.getArray()), P3, 3, null, target, k.error ?? recipe.error ?? 0.01);
        idx.setArray(new Uint32Array(out));
        F.compactPrimitive(p);
      } else if (ratio < 1) {
        F.weldPrimitive(p);
        F.simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: k.error ?? recipe.error ?? 0.002, lockBorder: !!(k.lockBorder ?? recipe.lockBorder) });
      }
    }
    const mesh = doc.createMesh(k.id);
    prims.forEach((p) => mesh.addPrimitive(p));
    // Alpha-cut leaves (some exports lose it): materials named in recipe.alphaMaterials.
    for (const p of prims) {
      const m = p.getMaterial();
      if (!m) continue;
      if (m.getAlphaMode() !== 'MASK' && (recipe.alphaMaterials || []).some((s) => m.getName().includes(s))) m.setAlphaMode('MASK').setDoubleSided(true);
      // Shrunk leaf textures lose thin needles at the usual 0.5 cut: recipe.alphaCutoff keeps more.
      if (m.getAlphaMode() === 'MASK' && recipe.alphaCutoff) m.setAlphaCutoff(recipe.alphaCutoff);
      // The game draws Lambert (map + vertex colours): emissive / metal-rough maps would only cost
      // download and memory (the maple's emissive copy of its leaves made it glow white).
      m.setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]).setMetallicRoughnessTexture(null);
    }
    // The game's Lambert look ignores bumpiness: normal maps would only cost download + memory.
    if (recipe.dropNormalMaps) for (const p of prims) p.getMaterial()?.setNormalTexture(null);
    const size = [max[0] - min[0], h, max[2] - min[2]].map((x) => +(x / h).toFixed(3));
    scene.addChild(doc.createNode(k.id).setMesh(mesh).setExtras({ size }));
    console.log(`  ${k.id.padEnd(16)} ${before} → ${tris(prims)} tris`);
  }
  for (const s of root.listScenes()) if (s !== scene) s.dispose();
  root.setDefaultScene(scene);
  for (const a of root.listAnimations()) a.dispose();
  await doc.transform(F.prune());
  return doc;
}

const groups = {};
for (const k of recipe.kinds) (groups[k.src] ||= []).push(k);
let final = null;
for (const [key, kinds] of Object.entries(groups)) {
  const doc = await packSource(key, kinds);
  if (!final) { final = doc; continue; }
  // Bring this source's kit scene into the final document; move its nodes to the main scene.
  F.mergeDocuments(final, doc);
  const [main, ...rest] = final.getRoot().listScenes();
  for (const s of rest) { for (const n of s.listChildren()) main.addChild(n); s.dispose(); }
}
// Drop every node the kit scene does not use (the rest of each pack), then its meshes go too.
const keep = new Set();
for (const n of final.getRoot().getDefaultScene().listChildren()) n.traverse((c) => keep.add(c));
for (const n of final.getRoot().listNodes()) if (!keep.has(n)) n.dispose();
// A GLB holds one buffer: point every accessor at the first one.
const [buffer, ...extra] = final.getRoot().listBuffers();
for (const a of final.getRoot().listAccessors()) a.setBuffer(buffer);
extra.forEach((b) => b.dispose());
// Leaf textures saved without transparency (the maple's leaves sit on white): pixels brighter
// than recipe.keyBright[material] (0-255 luma) become see-through, so the leaf cards cut cleanly.
for (const m of final.getRoot().listMaterials()) {
  const limit = Object.entries(recipe.keyBright || {}).find(([name]) => m.getName().includes(name))?.[1];
  const t = m.getBaseColorTexture();
  if (limit == null || !t) continue;
  const { data, info } = await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    if (luma > limit) data[i + 3] = 0;
  }
  t.setImage(await sharp(data, { raw: info }).png().toBuffer()).setMimeType('image/png');
  m.setAlphaMode('MASK').setAlphaCutoff(0.5).setDoubleSided(true);
}
// Textures: smaller (webp keeps the alpha of leaves) + meshopt compression for the geometry.
await final.transform(
  F.dedup(),
  F.prune(),
  F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [recipe.maxTexture, recipe.maxTexture], quality: recipe.quality ?? 80 }),
  F.meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
fs.mkdirSync(path.dirname(out), { recursive: true });
await io.write(out, final);
console.log(`wrote ${path.relative(ROOT, out)} ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
