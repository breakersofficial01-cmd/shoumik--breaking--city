// In-page half of tools/people-kit/pack-mixamo.js (runs in headless Chromium with three r170).
// run(name, 'info')   → stats of one FBX.
// run(name, 'export') → POSTs <base>.glb (one skinned mesh, one colour atlas, Mixamo skeleton).

import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

const texInfo = (t) => (t && t.image ? `${t.image.width}x${t.image.height}` : null);

/** FBX textures decode after loadAsync resolves: wait until every map has pixels (max 30 s). */
async function waitTextures(meshes) {
  const maps = [];
  for (const m of meshes) for (const x of [].concat(m.material)) if (x.map) maps.push(x.map);
  for (let t = 0; t < 300; t++) {
    if (maps.every((m) => m.image && (m.image.width || m.image.naturalWidth))) return;
    await new Promise((r) => setTimeout(r, 100));
  }
}

/**
 * 2026-12-04: some FBX files point at textures on the author's PC (C:/Users/...). --textures
 * "police_{mat}_diffuse.png" gives every material without a map the file named after it, from
 * the FBX folder ({mat} = material name).
 */
async function loadNamedTextures(meshes, pattern) {
  const L = new THREE.TextureLoader();
  for (const m of meshes) {
    for (const x of [].concat(m.material)) {
      if (x.map?.image?.width) continue; // a map whose file 404'd has no pixels
      const file = pattern.replace('{mat}', x.name);
      try { x.map = await L.loadAsync('/fbx/' + encodeURIComponent(file)); x.map.colorSpace = THREE.SRGBColorSpace; x.color?.set(0xffffff); } catch { /* flat colour */ }
    }
  }
}

// Weapons and props some Mixamo characters carry: not wanted on city people.
const DROP = /weapon|axe|cigar|sword|gun|shield/i;

export async function run(name, mode, texSize, height, texPattern) {
  const obj = await new FBXLoader().loadAsync('/fbx/' + encodeURIComponent(name));
  obj.updateMatrixWorld(true);
  const meshes = [];
  obj.traverse((o) => { if (o.isSkinnedMesh && !DROP.test(o.name)) meshes.push(o); });
  if (texPattern) await loadNamedTextures(meshes, texPattern);
  await waitTextures(meshes);
  if (mode === 'info') {
    const box = new THREE.Box3().setFromObject(obj);
    return {
      height: +(box.max.y - box.min.y).toFixed(2),
      bones: meshes[0]?.skeleton.bones.length,
      firstBone: meshes[0]?.skeleton.bones[0].name,
      chain: (() => { const out = []; for (let p = meshes[0]?.skeleton.bones[0]; p; p = p.parent) out.push(`${p.type}:${p.name}`); return out.join(' < '); })(),
      meshParents: meshes.map((m) => `${m.parent?.type}:${m.parent?.name}`).join(','),
      meshes: meshes.map((m) => {
        const mats = [].concat(m.material);
        const g = m.geometry;
        return {
          name: m.name,
          tris: (g.index ? g.index.count : g.attributes.position.count) / 3,
          groups: g.groups.length,
          mats: mats.map((x) => ({ n: x.name, map: texInfo(x.map), color: x.color?.getHexString(), op: x.opacity, tr: x.transparent })),
        };
      }),
    };
  }
  return exportGlb(obj, meshes, name.replace(/\.fbx$/i, ''), texSize, height);
}

/** Shoumik's skeleton at rest (assets/shoumik/shoumik.glb): world rotation per bone + standing hips height of his clips. */
let refTask = null;
function shoumikRest() {
  refTask ||= (async () => {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
    const L = new GLTFLoader();
    L.setMeshoptDecoder(MeshoptDecoder);
    const g = await L.loadAsync('/repo/assets/shoumik/shoumik.glb');
    g.scene.updateMatrixWorld(true);
    const rot = new Map();
    const pos = new Map();
    g.scene.traverse((o) => {
      if (!o.isBone) return;
      rot.set(o.name, o.getWorldQuaternion(new THREE.Quaternion()));
      pos.set(o.name, new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
    });
    const idle = g.animations.find((a) => a.name === 'idle');
    const t = idle?.tracks.find((x) => x.name === 'mixamorigHips.position');
    return { rot, pos, idleHipsY: t ? t.values[1] : 0 };
  })();
  return refTask;
}

/**
 * One skeleton for all parts: every bone any part uses, by name, with its bind inverse.
 * (Mixamo parts can each have their own partial skeleton.) Parents come first.
 */
function unionSkeleton(meshes) {
  const byName = new Map();
  for (const m of meshes) {
    m.skeleton.bones.forEach((b, i) => {
      if (!byName.has(b.name)) byName.set(b.name, { bone: b, inv: m.skeleton.boneInverses[i] });
    });
  }
  // add missing ancestors (a part may skip a parent bone) — inverse from the current world pose
  for (const { bone } of [...byName.values()]) {
    for (let p = bone.parent; p && p.isBone; p = p.parent) {
      if (!byName.has(p.name)) { p.updateMatrixWorld(true); byName.set(p.name, { bone: p, inv: p.matrixWorld.clone().invert() }); }
    }
  }
  // Rebuild the tree BY NAME: a bone taken from one part's skeleton may hang under a duplicate
  // copy of its parent (FBXLoader nests copies of 'Hips'); attach it to the chosen bone of that
  // name instead (world transform kept), so the whole body follows the same Hips.
  for (const { bone } of [...byName.values()]) {
    let p = bone.parent;
    while (p && p.isBone && (!byName.has(p.name) || p.name === bone.name)) p = p.parent;
    const want = p && p.isBone ? byName.get(p.name).bone : null;
    if (want && want !== bone.parent) { want.updateMatrixWorld(true); want.attach(bone); }
  }
  const list = [...byName.values()];
  const depth = (b) => { let d = 0; for (let p = b.parent; p && p.isBone; p = p.parent) d++; return d; };
  list.sort((a, b) => depth(a.bone) - depth(b.bone));
  return { bones: list.map((x) => x.bone), inverses: list.map((x) => x.inv) };
}

/**
 * Merge every skinned part into one mesh with one texture atlas, rename bones, scale to metres.
 * Atlas: each source material gets a square cell (its texture resized, or its flat colour);
 * UVs are remapped into the cell (wrapped UVs are folded with fract first).
 */
export async function exportGlb(obj, meshes, base, texSize, height) {
  const U = unionSkeleton(meshes);
  const skeleton = { bones: U.bones, boneInverses: U.inverses };
  // 1) collect (geometry, material) pieces
  const pieces = [];
  for (const m of meshes) {
    const mats = [].concat(m.material);
    let g = m.geometry.clone();
    if (g.index) g = g.toNonIndexed();
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const grp of groups) {
      const mat = mats[grp.materialIndex] || mats[0];
      if (mat.opacity === 0) continue;
      const part = new THREE.BufferGeometry();
      for (const key of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
        const a = g.attributes[key];
        if (!a) continue;
        part.setAttribute(key, new THREE.BufferAttribute(a.array.slice(grp.start * a.itemSize, (grp.start + grp.count) * a.itemSize), a.itemSize));
      }
      if (!part.attributes.uv) part.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(grp.count * 2), 2));
      part.applyMatrix4(m.bindMatrix); // into bind (world) space: the merged mesh binds with identity
      // Bone indices of this mesh → indices in the shared skeleton (by bone name).
      const map = m.skeleton.bones.map((b) => skeleton.bones.findIndex((s) => s.name === b.name));
      const si = part.attributes.skinIndex.array;
      for (let i = 0; i < si.length; i++) si[i] = Math.max(0, map[si[i]]);
      pieces.push({ g: part, mat });
    }
  }
  // 2) atlas
  const mats = [...new Set(pieces.map((p) => p.mat))];
  const cols = Math.ceil(Math.sqrt(mats.length));
  const cell = texSize / cols;
  const cv = document.createElement('canvas');
  cv.width = cv.height = texSize;
  const ctx = cv.getContext('2d');
  mats.forEach((mat, i) => {
    const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
    if (mat.map?.image) ctx.drawImage(mat.map.image, x, y, cell, cell);
    else { ctx.fillStyle = '#' + (mat.color?.getHexString() || 'aaaaaa'); ctx.fillRect(x, y, cell, cell); }
    if (mat.map?.image && mat.color && mat.color.getHex() !== 0xffffff) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = '#' + mat.color.getHexString(); ctx.fillRect(x, y, cell, cell);
      ctx.globalCompositeOperation = 'source-over';
    }
  });
  const pad = 2 / texSize; // keep samples inside the cell
  for (const p of pieces) {
    const i = mats.indexOf(p.mat);
    const cx = (i % cols) / cols, cy = Math.floor(i / cols) / cols;
    const uv = p.g.attributes.uv.array;
    for (let k = 0; k < uv.length; k += 2) {
      let u = uv[k] - Math.floor(uv[k]), v = uv[k + 1] - Math.floor(uv[k + 1]);
      u = pad + u * (1 / cols - 2 * pad); v = pad + v * (1 / cols - 2 * pad);
      // FBX textures load with flipY: GL v=1 is the image top. Cell row cy counts from the top.
      uv[k] = cx + u;
      uv[k + 1] = 1 - cy - 1 / cols + v;
    }
  }
  let merged = BufferGeometryUtils.mergeGeometries(pieces.map((p) => p.g));
  merged = BufferGeometryUtils.mergeVertices(merged, 1e-4);
  // 3) scene: bones renamed like shoumik.glb ("mixamorig:Hips" / "mixamorig1Hips" → "mixamorigHips")
  for (const b of skeleton.bones) b.name = b.name.replace(/:/g, '').replace(/^mixamorig\d+/, 'mixamorig');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  // alphaTest: hair cards / eyelashes keep their cut-out (exported as alphaMode MASK)
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0, name: 'body', alphaTest: 0.5 });
  const mesh = new THREE.SkinnedMesh(merged, mat);
  mesh.name = base;
  const holder = new THREE.Group();
  holder.name = base;
  // Root bone goes under the holder with its world transform baked in (FBX parents are unit-ish).
  // Every top-level bone (parent is not one of our bones: Hips, and stray extra roots some files have)
  // moves under the holder with its world transform baked in.
  // (Parent not in this skeleton counts too: FBXLoader can nest duplicate 'Hips' copies.)
  const roots = skeleton.bones.filter((x) => !skeleton.bones.includes(x.parent));
  for (const b of roots) {
    b.updateMatrixWorld(true);
    const w = b.matrixWorld.clone();
    holder.add(b);
    w.decompose(b.position, b.quaternion, b.scale);
  }
  // Prune: anything hanging off a bone that is not one of our bones (dropped props, the FBX's
  // duplicate bone copies) would otherwise be exported as extra nodes.
  for (const b of skeleton.bones) for (const c of [...b.children]) if (!skeleton.bones.includes(c)) b.remove(c);
  holder.add(mesh);
  holder.updateMatrixWorld(true);
  // Re-orient every bone frame to Shoumik's rest frame (joint positions unchanged), then bind
  // fresh: the mesh looks identical, and Shoumik's clips (local rotations) now play correctly.
  const ref = await shoumikRest();
  const order = [];
  (function walk(list) { for (const b of list) { order.push(b); walk(b.children.filter((c) => c.isBone)); } })(roots);
  const wPos = new Map(order.map((b) => [b, new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)]));
  // New world rotation of each bone = Shoumik's rest rotation, turned (shortest arc) so that the
  // bone points at OUR next joint the way Shoumik's points at his. Shoumik's rest is not a clean
  // T-pose, so this also absorbs the pose difference (arms hang right in every clip).
  const PRIMARY = { mixamorigHips: 'mixamorigSpine', mixamorigSpine2: 'mixamorigNeck' };
  const wRot = new Map();
  const turn = new Map();
  for (const b of order) {
    const rs = ref.rot.get(b.name);
    if (!rs) { wRot.set(b, b.getWorldQuaternion(new THREE.Quaternion())); turn.set(b, new THREE.Quaternion()); continue; }
    const kids = b.children.filter((c) => c.isBone && ref.pos.has(c.name));
    const child = kids.find((c) => c.name === PRIMARY[b.name]) || kids.find((c) => /Middle1$/.test(c.name)) || kids[0];
    let C;
    if (child) {
      const dt = wPos.get(child).clone().sub(wPos.get(b)).normalize();
      const ds = ref.pos.get(child.name).clone().sub(ref.pos.get(b.name)).normalize();
      C = new THREE.Quaternion().setFromUnitVectors(ds, dt);
    } else C = (b.parent && turn.get(b.parent)) || new THREE.Quaternion(); // end bones: like the parent
    turn.set(b, C);
    wRot.set(b, C.clone().multiply(rs));
  }
  const one = new THREE.Vector3(1, 1, 1);
  for (const b of order) {
    const world = new THREE.Matrix4().compose(wPos.get(b), wRot.get(b), one);
    b.parent.updateMatrixWorld(true);
    world.premultiply(b.parent.matrixWorld.clone().invert()).decompose(b.position, b.quaternion, b.scale);
    b.updateMatrixWorld(true);
  }
  mesh.bind(new THREE.Skeleton(skeleton.bones), new THREE.Matrix4());
  // metres + soles at 0: scaled to the requested standing height (FBX units differ per file)
  const box = new THREE.Box3().setFromObject(mesh, true);
  const h = box.max.y - box.min.y;
  const s = (height || 1.75) / h;
  const scene = new THREE.Group();
  scene.add(holder);
  holder.scale.setScalar(s);
  holder.position.y = -box.min.y * s;
  scene.updateMatrixWorld(true);
  // Hips position tracks of Shoumik's clips → this body: p = p_shoumik × hipsScale. Shoumik's
  // tracks are in his hips-parent units (standing hips height = first frame of 'idle'); our
  // holder frame has the same axes, so one factor maps them (sitting / falling heights scale too).
  const hips = skeleton.bones.find((b) => b.name === 'mixamorigHips');
  if (hips && ref.idleHipsY) scene.userData.hipsScale = hips.position.y / ref.idleHipsY;
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: false });
  await fetch(`/save/${base}.glb`, { method: 'POST', body: glb });
  return { tris: (merged.index ? merged.index.count : merged.attributes.position.count) / 3, mats: mats.length, height: +(h * s).toFixed(2), bones: skeleton.bones.length, root: skeleton.bones[0].name };
}
