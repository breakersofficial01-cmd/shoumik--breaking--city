// In-page half of tools/people-kit/autorig.js (headless Chromium, three r170). 2026-12-04.
//
// Gives a STATIC character model (no skeleton: the owner's citizen pack, AI-made police woman)
// the Mixamo skeleton Shoumik uses, so his clips play on it like on the Mixamo crowd bodies:
//   1. bake the chosen node's meshes into one space, feet on y = 0, centred, facing +z;
//   2. place the joints (Hips … HeadTop_End, arms, legs) from Shoumik's proportions, refined by
//      the mesh itself (torso / leg slices, fingertip = the arm's furthest vertex) or taken from
//      the recipe's `joints` (fractions of the height, see autorig.json);
//   3. skin weights = nearest bone segments (inverse distance ^4, top 4), limbs only on their own side;
//   4. hand over to mixamo-page.js → exportGlb (one atlas, bones turned into Shoumik's rest frames,
//      metres, hipsScale) so the result is exactly like any other assets/people/mixamo/*.glb.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { exportGlb } from './mixamo-page.js';

const P = 'mixamorig';
// bone → parent ('' = root). End bones (no weights of their own) close the chains.
const TREE = {
  Hips: '', Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck', HeadTop_End: 'Head',
  LeftShoulder: 'Spine2', LeftArm: 'LeftShoulder', LeftForeArm: 'LeftArm', LeftHand: 'LeftForeArm', LeftHandMiddle1: 'LeftHand',
  RightShoulder: 'Spine2', RightArm: 'RightShoulder', RightForeArm: 'RightArm', RightHand: 'RightForeArm', RightHandMiddle1: 'RightHand',
  LeftUpLeg: 'Hips', LeftLeg: 'LeftUpLeg', LeftFoot: 'LeftLeg', LeftToeBase: 'LeftFoot', LeftToe_End: 'LeftToeBase',
  RightUpLeg: 'Hips', RightLeg: 'RightUpLeg', RightFoot: 'RightLeg', RightToeBase: 'RightFoot', RightToe_End: 'RightToeBase',
};
// segment each weighted bone covers: bone joint → this joint
const TIP = {
  Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', Head: 'HeadTop_End',
  LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', LeftHand: 'LeftHandTip',
  RightShoulder: 'RightArm', RightArm: 'RightForeArm', RightForeArm: 'RightHand', RightHand: 'RightHandTip',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', LeftToeBase: 'LeftToe_End',
  RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase', RightToeBase: 'RightToe_End',
};
const sideOf = (name) => (name.startsWith('Left') ? 1 : name.startsWith('Right') ? -1 : 0);
// where elbow / wrist / middle knuckle sit along shoulder → fingertip (Mixamo proportions)
const ARM = { ForeArm: 0.41, Hand: 0.77, HandMiddle1: 0.87 };

let tplTask = null;
/** Shoumik's joints as fractions of his height (feet at 0, centred). */
function template() {
  tplTask ||= (async () => {
    const L = new GLTFLoader();
    L.setMeshoptDecoder(MeshoptDecoder);
    const g = await L.loadAsync('/repo/assets/shoumik/shoumik.glb');
    g.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g.scene, true);
    const H = box.max.y - box.min.y;
    const pos = {};
    g.scene.traverse((o) => {
      if (!o.isBone) return;
      const n = o.name.replace(/^mixamorig\d*:?/, '');
      const v = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
      pos[n] = [v.x / H, (v.y - box.min.y) / H, v.z / H];
    });
    return pos;
  })();
  return tplTask;
}

/** Every vertex of the pieces as a flat [x,y,z,...] list (for the slice measurements). */
function allVerts(pieces) {
  const out = [];
  for (const p of pieces) {
    const a = p.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) out.push(a.getX(i), a.getY(i), a.getZ(i));
  }
  return out;
}

/** Mean x, z of the vertices with y in [y0, y1] that pass f(x, z). */
function slice(V, y0, y1, f) {
  let sx = 0, sz = 0, n = 0;
  for (let i = 0; i < V.length; i += 3) {
    const y = V[i + 1];
    if (y < y0 || y > y1 || !f(V[i], V[i + 2])) continue;
    sx += V[i]; sz += V[i + 2]; n++;
  }
  return n ? [sx / n, sz / n] : null;
}

/** Joint positions (model units) for a body of height H whose vertices are V. */
function placeJoints(V, H, tpl, over) {
  const J = {};
  const T = (n) => new THREE.Vector3(tpl[n][0] * H, tpl[n][1] * H, tpl[n][2] * H);
  const torso = (x) => Math.abs(x) < 0.11 * H;
  for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) {
    const v = T(n);
    const c = slice(V, v.y - 0.015 * H, v.y + 0.015 * H, torso);
    J[n] = new THREE.Vector3(0, v.y, c ? c[1] : v.z);
  }
  J.HeadTop_End = new THREE.Vector3(0, H, J.Head.z);
  for (const s of ['Left', 'Right']) {
    const sg = s === 'Left' ? 1 : -1;
    const own = (x) => sg * x > 0.004 * H && sg * x < 0.2 * H;
    // legs
    J[s + 'UpLeg'] = new THREE.Vector3(sg * Math.abs(tpl[s + 'UpLeg'][0]) * H, tpl[s + 'UpLeg'][1] * H, J.Hips.z);
    for (const n of ['Leg', 'Foot']) {
      const y = tpl[s + n][1] * H;
      const c = slice(V, y - 0.012 * H, y + 0.012 * H, own);
      J[s + n] = new THREE.Vector3(c ? c[0] : sg * Math.abs(tpl[s + n][0]) * H, y, c ? c[1] : 0);
    }
    let toe = J[s + 'Foot'].z;
    for (let i = 0; i < V.length; i += 3) if (V[i + 1] < 0.05 * H && own(V[i])) toe = Math.max(toe, V[i + 2]);
    const fx = J[s + 'Foot'].x, ty = 0.015 * H;
    J[s + 'ToeBase'] = new THREE.Vector3(fx, ty, J[s + 'Foot'].z + 0.68 * (toe - J[s + 'Foot'].z));
    J[s + 'Toe_End'] = new THREE.Vector3(fx, ty, toe);
    // shoulders + arms: fingertip = furthest vertex out to this side above the hips
    J[s + 'Shoulder'] = new THREE.Vector3(sg * Math.abs(tpl[s + 'Shoulder'][0]) * H, tpl[s + 'Shoulder'][1] * H, J.Spine2.z);
    J[s + 'Arm'] = new THREE.Vector3(sg * Math.abs(tpl[s + 'Arm'][0]) * H, tpl[s + 'Arm'][1] * H, J.Spine2.z);
    let tip = null, best = -Infinity;
    for (let i = 0; i < V.length; i += 3) {
      if (V[i + 1] < 0.3 * H) continue;
      if (sg * V[i] > best) { best = sg * V[i]; tip = new THREE.Vector3(V[i], V[i + 1], V[i + 2]); }
    }
    J[s + 'HandTip'] = tip;
  }
  // recipe overrides (fractions of H, x = the character's left)
  for (const [n, v] of Object.entries(over || {})) if (Array.isArray(v)) J[n] = new THREE.Vector3(v[0] * H, v[1] * H, v[2] * H);
  for (const s of ['Left', 'Right']) {
    const a = J[s + 'Arm'], t = J[s + 'HandTip'];
    for (const [n, r] of Object.entries(ARM)) if (!(over && over[s + n])) J[s + n] = a.clone().lerp(t, r);
  }
  return J;
}

/** Distance from p to segment a–b. */
const _ab = new THREE.Vector3(), _ap = new THREE.Vector3();
function segDist(p, a, b) {
  _ab.subVectors(b, a); _ap.subVectors(p, a);
  const t = THREE.MathUtils.clamp(_ap.dot(_ab) / Math.max(_ab.lengthSq(), 1e-9), 0, 1);
  return _ap.sub(_ab.multiplyScalar(t)).length();
}

/** skinIndex / skinWeight for one geometry: the 4 nearest allowed segments, weight 1/d^4. */
function skin(geo, J, names, H, legsMode, splitBelow) {
  const pos = geo.attributes.position, n = pos.count;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const segs = Object.keys(TIP).map((b) => ({ i: names.indexOf(b), name: b, a: J[b], b: J[TIP[b]], side: sideOf(b), leg: /Leg|Foot|Toe/.test(b) }));
  const p = new THREE.Vector3(), eps = (0.01 * H) ** 2;
  const hipsY = J.Hips.y;
  const splitY = (splitBelow ?? 1) * H; // 'nearest' legs: hard split only below this (a skirt above blends)
  const sideOfVert = new Int8Array(n);
  for (let v = 0; v < n; v++) {
    p.fromBufferAttribute(pos, v);
    const vs = p.x > 0.015 * H ? 1 : p.x < -0.015 * H ? -1 : 0;
    // legsMode 'nearest' (legs crossing the middle, e.g. modelled mid-stride): below the hips a
    // vertex belongs to the leg whose bones are nearer, whatever side of x = 0 it is on.
    let legSide = 0;
    if (legsMode === 'nearest' && p.y < Math.min(hipsY, splitY)) {
      let dl = Infinity, dr = Infinity;
      for (const s of segs) {
        if (!s.leg) continue;
        const d = segDist(p, s.a, s.b);
        if (s.side > 0) dl = Math.min(dl, d); else dr = Math.min(dr, d);
      }
      legSide = dl < dr ? 1 : -1;
      sideOfVert[v] = legSide;
    }
    const cand = [];
    for (const s of segs) {
      if (legSide && s.leg) { if (s.side !== legSide) continue; } // the nearer leg only
      else if (s.side && vs && s.side !== vs) continue; // limbs never pull the other side
      if (s.leg && p.y > hipsY + 0.06 * H) continue; // legs never pull the chest
      let d = segDist(p, s.a, s.b);
      if (p.y < hipsY && /Shoulder$|Arm$/.test(s.name) && !/ForeArm$/.test(s.name)) d *= 3; // below the hips: not the upper arm
      cand.push([d, s.i]);
    }
    cand.sort((x, y) => x[0] - y[0]);
    const top = cand.slice(0, 4).map(([d, i]) => [1 / (d * d + eps) ** 2, i]);
    const sum = top.reduce((a, x) => a + x[0], 0);
    const kept = top.filter((x) => x[0] / sum > 0.04);
    const s2 = kept.reduce((a, x) => a + x[0], 0);
    kept.forEach(([w, i], k) => { si[v * 4 + k] = i; sw[v * 4 + k] = w / s2; });
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  // Triangles joining the two split legs (welded heels, a sheet between the shoes) would
  // stretch when the legs move apart: drop them.
  // Only near the floor: higher up the legs of a mid-stride model touch, and cutting there leaves holes.
  if (legsMode === 'nearest' && geo.index) {
    const idx = geo.index.array, keep = [], low = 0.12 * H;
    for (let t = 0; t < idx.length; t += 3) {
      if (pos.getY(idx[t]) > low && pos.getY(idx[t + 1]) > low && pos.getY(idx[t + 2]) > low) { keep.push(idx[t], idx[t + 1], idx[t + 2]); continue; }
      const a = sideOfVert[idx[t]], b = sideOfVert[idx[t + 1]], c = sideOfVert[idx[t + 2]];
      if ((a && b && a !== b) || (b && c && b !== c) || (a && c && a !== c)) continue;
      keep.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    geo.setIndex(keep);
  }
}

/**
 * item: { id, src, node?, height, joints?, turn? (degrees about y), texSize?, legs? ('nearest'), splitBelow? (fraction of H) }
 * POSTs <id>.glb and <id>-joints.json (joint fractions, for checking / writing overrides).
 */
export async function run(item) {
  const g = await new GLTFLoader().loadAsync('/src/' + encodeURIComponent(item.src));
  g.scene.updateMatrixWorld(true);
  let root = g.scene;
  // GLTFLoader turns spaces in node names into '_'
  const want = item.node && THREE.PropertyBinding.sanitizeNodeName(item.node);
  if (want) g.scene.traverse((o) => { if (o.name === want && root === g.scene) root = o; });
  if (want && root === g.scene) throw new Error('node not found: ' + item.node);
  const pieces = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    if (item.turn) geo.rotateY(THREE.MathUtils.degToRad(item.turn));
    // glTF images are not flipped (v = 0 is the top); exportGlb expects FBX-style v (1 = top)
    const uv = geo.attributes.uv;
    if (uv) for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    pieces.push({ geometry: geo, material: o.material });
  });
  // feet on 0, legs centred on x = z = 0
  const box = new THREE.Box3();
  for (const p of pieces) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); }
  const H = box.max.y - box.min.y;
  const legs = new THREE.Box3();
  const _v = new THREE.Vector3();
  for (const p of pieces) {
    const a = p.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) if (a.getY(i) < box.min.y + 0.35 * H) legs.expandByPoint(_v.fromBufferAttribute(a, i));
  }
  const c = legs.getCenter(new THREE.Vector3());
  for (const p of pieces) p.geometry.translate(-c.x, -box.min.y, -c.z);
  const J = placeJoints(allVerts(pieces), H, await template(), item.joints);
  // bones: world rest = joint position, no rotation (exportGlb turns them into Shoumik's frames)
  const names = Object.keys(TREE);
  const bones = names.map((n) => { const b = new THREE.Bone(); b.name = P + n; return b; });
  const holder = new THREE.Group();
  names.forEach((n, i) => {
    const parent = TREE[n] ? bones[names.indexOf(TREE[n])] : holder;
    bones[i].position.copy(J[n]).sub(TREE[n] ? J[TREE[n]] : new THREE.Vector3());
    parent.add(bones[i]);
  });
  holder.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const meshes = pieces.map((p) => {
    skin(p.geometry, J, names, H, item.legs, item.splitBelow);
    const m = new THREE.SkinnedMesh(p.geometry, p.material);
    holder.add(m);
    m.bind(skeleton, new THREE.Matrix4());
    return m;
  });
  const jointsOut = Object.fromEntries(Object.entries(J).map(([k, v]) => [k, v.toArray().map((x) => +(x / H).toFixed(3))]));
  await fetch(`/save/${item.id}-joints.json`, { method: 'POST', body: JSON.stringify(jointsOut, null, 1) });
  return exportGlb(holder, meshes, item.id, item.texSize || 1024, item.height);
}
