// Plane models (Roadmap 2 S10), code-built — no CC0 plane model could be downloaded (Kenney and
// Quaternius have no aeroplane pack; Poly Pizza answers with a Cloudflare check). Shared by the
// planes feature (flyable 'highwing' / 'lowwing' planes) and the airport feature (the 'airliner'
// of the passenger flights and the parked ones).
//
//   buildPlaneModel(id, T)  → { group, body, prop, blur, wheels: [] , beacon }
//       T = data/planes.json → types.<id> (style, colors) or data/airport.json → airliner
//       prop  spins round its own z axis (null for the airliner: jet engines)
//   loadPlaneGlb(game, assetId)  a real GLB (asset registry id in T.model), or null — later, when
//       a CC0 plane is found: nose towards +z, wheels on y = 0, metres.
// Local frame like vehicles: +z = forward (nose), +x = LEFT, y = up, wheels stand on y = 0.
// Plain colours and stripes only: no real brand, airline, army or police markings.

import * as THREE from 'three';
import { VBuilder } from '../vehicles/shapes.js';
import { markGlow } from '../../world/graphics/glow.js';

const bodies = new Map();
let material = null;
let propGeo = null;
let blurGeo = null;

/**
 * Lofted tube along z through `secs` = [{ z, w (half width), h (half height), y (centre) }];
 * colour(k, n, y) picks the colour of side k of n at height y. Ends are capped.
 */
function loft(vb, secs, n, colour) {
  const ring = (s) => {
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.PI / n;
      pts.push([Math.cos(a) * s.w, s.y + Math.sin(a) * s.h, s.z]);
    }
    return pts;
  };
  const rings = secs.map(ring);
  for (let i = 0; i + 1 < secs.length; i++) {
    const A = rings[i], B = rings[i + 1];
    const mid = [0, (secs[i].y + secs[i + 1].y) / 2, (secs[i].z + secs[i + 1].z) / 2];
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      vb.quad(A[k], A[j], B[j], B[k], colour(k, n, (A[k][1] + A[j][1]) / 2 - secs[i].y), mid);
    }
  }
  for (const [idx, sign] of [[0, 1], [secs.length - 1, -1]]) {
    const R = rings[idx], s = secs[idx];
    const inside = [0, s.y, s.z + sign * 0.5];
    for (let k = 0; k < n; k += 2) vb.quad(R[k], R[(k + 1) % n], R[(k + 2) % n], [0, s.y, s.z], colour(k, n, 0), inside);
  }
}

/** A flat wing panel (thickness t) from a root chord to a tip chord. Points: [x, y, z0, z1]. */
function wing(vb, root, tip, t, c, tipC = c) {
  for (const s of [1, -1]) {
    const r0 = [s * root[0], root[1], root[2]], r1 = [s * root[0], root[1], root[3]];
    const t0 = [s * tip[0], tip[1], tip[2]], t1 = [s * tip[0], tip[1], tip[3]];
    const up = (p, d) => [p[0], p[1] + d, p[2]];
    const mid = [s * (root[0] + tip[0]) / 2, (root[1] + tip[1]) / 2, (root[2] + root[3] + tip[2] + tip[3]) / 4];
    vb.quad(up(r0, t), up(r1, t), up(t1, t), up(t0, t), c, mid);         // top
    vb.quad(r0, r1, t1, t0, c, mid);                                     // bottom
    vb.quad(r1, t1, up(t1, t), up(r1, t), c, mid);                       // leading edge
    vb.quad(r0, t0, up(t0, t), up(r0, t), c, mid);                       // trailing edge
    vb.quad(t0, t1, up(t1, t), up(t0, t), tipC, mid);                    // tip
  }
}

/** A wheel (a short octagonal drum across x) at (x, r, z). */
function wheel(vb, x, z, r, w, c) {
  const n = 8;
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
    const p = (a, s) => [x + s * w, r + Math.sin(a) * r, z + Math.cos(a) * r];
    vb.quad(p(a0, -1), p(a1, -1), p(a1, 1), p(a0, 1), c, [x, r, z]);
    vb.quad(p(a0, 1), p(a1, 1), [x + w, r, z], [x + w, r, z], c, [x - w, r, z]);
    vb.quad(p(a0, -1), p(a1, -1), [x - w, r, z], [x - w, r, z], c, [x + w, r, z]);
  }
}

/** High-wing light plane (a Sparrow): cabin under the wing, struts, fixed tricycle gear. */
function highWing(vb, C) {
  const body = (k, n, dy) => (dy > 0.25 && dy < 0.5 ? C.glass : Math.abs(dy) < 0.08 ? C.stripe : dy < -0.2 ? C.belly || C.body : C.body);
  loft(vb, [
    { z: -4.6, w: 0.08, h: 0.12, y: 1.6 },
    { z: -2.6, w: 0.32, h: 0.32, y: 1.45 },
    { z: -0.8, w: 0.62, h: 0.58, y: 1.42 },
    { z: 1.9, w: 0.62, h: 0.58, y: 1.42 },
    { z: 2.6, w: 0.5, h: 0.42, y: 1.32 },
    { z: 3.55, w: 0.3, h: 0.26, y: 1.32 },
  ], 8, body);
  vb.box({ w: 0.6, tw: 0.4, y0: 1.85, y1: 2.0, z0: 1.5, z1: 2.45, tz1: 1.6, c: C.glass, skip: 'bk' }); // windscreen
  wing(vb, [0.4, 2.0, -0.5, 1.0], [5.6, 2.06, -0.4, 0.85], 0.13, C.body, C.stripe);
  vb.box({ w: 0.62, y0: 1.98, y1: 2.06, z0: -0.5, z1: 1.0, c: C.body, skip: '' });
  for (const s of [1, -1]) vb.beam([s * 0.55, 1.0, 0.3], [s * 2.7, 2.0, 0.3], 0.07, C.dark);
  wing(vb, [0.1, 1.55, -4.65, -3.75], [1.95, 1.55, -4.6, -4.0], 0.07, C.body, C.stripe);
  vb.box({ w: 0.04, y0: 1.6, y1: 2.95, z0: -4.75, z1: -3.4, tz0: -4.7, tz1: -4.25, c: C.stripe });
  vb.box({ w: 0.14, y0: 1.2, y1: 1.45, z0: 3.5, z1: 3.85, tz1: 3.75, c: C.dark }); // spinner
  for (const s of [1, -1]) {
    vb.beam([s * 0.5, 0.95, -0.15], [s * 1.15, 0.32, -0.15], 0.08, C.dark);
    wheel(vb, s * 1.15, -0.15, 0.3, 0.1, '#1b1b1d');
  }
  vb.beam([0, 0.9, 2.75], [0, 0.3, 2.75], 0.07, C.dark);
  wheel(vb, 0, 2.75, 0.26, 0.08, '#1b1b1d');
  return { prop: { y: 1.32, z: 3.9, r: 0.95 } };
}

/** Low-wing sport plane (a Falcon): bubble canopy, longer nose, retractable-looking gear. */
function lowWing(vb, C) {
  const body = (k, n, dy) => (Math.abs(dy) < 0.06 ? C.stripe : dy < -0.15 ? C.belly || C.body : C.body);
  loft(vb, [
    { z: -4.8, w: 0.08, h: 0.1, y: 1.3 },
    { z: -2.4, w: 0.36, h: 0.3, y: 1.15 },
    { z: -0.4, w: 0.56, h: 0.45, y: 1.1 },
    { z: 2.0, w: 0.54, h: 0.4, y: 1.08 },
    { z: 3.6, w: 0.36, h: 0.3, y: 1.05 },
    { z: 4.35, w: 0.12, h: 0.1, y: 1.05 },
  ], 8, body);
  vb.box({ w: 0.42, tw: 0.2, y0: 1.45, y1: 1.95, z0: -1.0, z1: 1.6, tz0: -0.4, tz1: 0.9, c: C.glass, skip: 'b' }); // canopy
  wing(vb, [0.4, 0.72, -0.7, 1.2], [4.8, 0.95, -0.35, 0.7], 0.14, C.body, C.stripe);
  wing(vb, [0.1, 1.25, -4.85, -4.0], [1.7, 1.3, -4.8, -4.3], 0.07, C.body, C.stripe);
  vb.box({ w: 0.04, y0: 1.3, y1: 2.55, z0: -4.9, z1: -3.6, tz0: -4.85, tz1: -4.4, c: C.stripe });
  for (const s of [1, -1]) {
    vb.beam([s * 1.3, 0.75, 0.3], [s * 1.3, 0.3, 0.3], 0.08, C.dark);
    wheel(vb, s * 1.3, 0.3, 0.28, 0.09, '#1b1b1d');
  }
  vb.beam([0, 0.8, 3.3], [0, 0.26, 3.3], 0.07, C.dark);
  wheel(vb, 0, 3.3, 0.24, 0.07, '#1b1b1d');
  return { prop: { y: 1.05, z: 4.45, r: 0.92 } };
}

/** Move every vertex added since vertex `from` sideways by dx (loft() builds round x = 0). */
function shiftX(geoBuilder, from, dx) {
  for (let i = from * 3; i < geoBuilder.pos.length; i += 3) geoBuilder.pos[i] += dx;
}

function bodyGeometry(id, T) {
  const vb = new VBuilder();
  const C = T.colors;
  let info;
  if (T.style === 'airliner') info = airliner(vb, C);
  else info = T.style === 'lowwing' ? lowWing(vb, C) : highWing(vb, C);
  return { geometry: vb.build(), info };
}

/** Twin-jet airliner (passenger flights): white, a coloured cheat line and tail, no logos.
 *  The engines are lofted round x = 0 and then moved under the wings (shiftX). */
function airliner(vb, C) {
  const realLoft = loft;
  const info = (() => {
    const body = (k, n, dy) => (dy < -1.0 ? C.belly : Math.abs(dy - 0.15) < 0.14 ? C.stripe : C.body);
    realLoft(vb, [
      { z: -17, w: 0.35, h: 0.45, y: 4.9 },
      { z: -12, w: 1.5, h: 1.6, y: 3.95 },
      { z: -8, w: 2.15, h: 2.15, y: 3.45 },
      { z: 10, w: 2.15, h: 2.15, y: 3.45 },
      { z: 13.5, w: 1.75, h: 1.7, y: 3.3 },
      { z: 15.6, w: 0.9, h: 0.9, y: 3.0 },
      { z: 16.6, w: 0.15, h: 0.15, y: 2.85 },
    ], 12, body);
    for (const s of [1, -1]) {
      const start = vb.count;
      realLoft(vb, [
        { z: -1.6, w: 0.55, h: 0.55, y: 1.85 },
        { z: -0.6, w: 0.85, h: 0.85, y: 1.85 },
        { z: 2.6, w: 0.92, h: 0.92, y: 1.85 },
        { z: 3.2, w: 0.8, h: 0.8, y: 1.85 },
      ], 10, (k, n, dy) => (dy > 0.6 ? C.stripe : C.engine));
      shiftX(vb, start, s * 6);
      vb.box({ x: s * 6, w: 0.12, y0: 2.6, y1: 3.0, z0: -0.4, z1: 2.4, c: C.body });
    }
    for (const s of [1, -1]) {
      vb.box({ x: s * 2.06, w: 0.06, y0: 3.05, y1: 3.4, z0: -9.5, z1: 10.5, c: C.window, skip: 'b' });
      vb.box({ x: s * 0.75, w: 0.55, y0: 3.75, y1: 4.05, z0: 14.2, z1: 15.0, c: C.window, skip: 'bk' });
      vb.beam([s * 2.8, 2.0, -1.0], [s * 2.8, 0.6, -1.0], 0.22, C.dark);
      wheel(vb, s * 2.55, -1.0, 0.55, 0.18, '#1b1b1d');
      wheel(vb, s * 3.05, -1.0, 0.55, 0.18, '#1b1b1d');
    }
    for (const z of [11.6, -9.9]) vb.box({ x: 2.08, w: 0.05, y0: 2.2, y1: 4.1, z0: z - 0.5, z1: z + 0.5, c: C.door, skip: 'b' });
    wing(vb, [1.6, 2.1, -3.5, 4.0], [16, 3.0, -8.4, -6.4], 0.32, C.body, C.stripe);
    wing(vb, [0.4, 4.9, -17, -13.2], [6.2, 5.3, -18.6, -17.0], 0.18, C.tail, C.tail);
    vb.box({ w: 0.12, y0: 5.0, y1: 11.2, z0: -17.6, z1: -11.2, tz0: -19.6, tz1: -16.4, c: C.tail });
    vb.beam([0, 1.6, 12.4], [0, 0.45, 12.4], 0.16, C.dark);
    wheel(vb, 0, 12.4, 0.45, 0.16, '#1b1b1d');
    return { prop: null };
  })();
  return info;
}

function shared() {
  if (material) return;
  material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 });
  const p = new VBuilder();
  p.box({ w: 0.07, y0: 0.08, y1: 1, z0: -0.03, z1: 0.03, c: '#1a1a1c', skip: '' });
  p.box({ w: 0.07, y0: -1, y1: -0.08, z0: -0.03, z1: 0.03, c: '#1a1a1c', skip: '' });
  propGeo = p.build();
  blurGeo = new THREE.CircleGeometry(1, 20);
}

/** A plane model for type `id` (T = its data). */
export function buildPlaneModel(id, T) {
  shared();
  if (!bodies.has(id)) bodies.set(id, bodyGeometry(id, T));
  const { geometry, info } = bodies.get(id);
  const group = new THREE.Group();
  group.name = `plane-${id}`;
  group.rotation.order = 'YXZ';
  const body = new THREE.Mesh(geometry, material);
  body.castShadow = true;
  group.add(body);
  let prop = null, blur = null;
  if (info.prop) {
    prop = new THREE.Mesh(propGeo, material);
    prop.scale.setScalar(info.prop.r);
    prop.position.set(0, info.prop.y, info.prop.z);
    group.add(prop);
    blur = new THREE.Mesh(blurGeo, new THREE.MeshBasicMaterial({ color: '#2a2a2c', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    blur.scale.setScalar(info.prop.r);
    blur.position.set(0, info.prop.y, info.prop.z + 0.02);
    blur.userData.noCastShadow = true;
    blur.visible = false;
    group.add(blur);
  }
  // Navigation lights: red on the left wing tip, green on the right, a white tail light.
  const span = T.style === 'airliner' ? 16 : T.style === 'lowwing' ? 4.8 : 5.6;
  const wingY = T.style === 'airliner' ? 3.2 : T.style === 'lowwing' ? 1.0 : 2.1;
  const lights = new THREE.Group();
  const dot = new THREE.SphereGeometry(T.style === 'airliner' ? 0.22 : 0.09, 6, 4);
  for (const [x, hex] of [[span, '#ff2a2a'], [-span, '#2aff6a']]) {
    const m = new THREE.Mesh(dot, markGlow(new THREE.MeshBasicMaterial({ color: hex }), 'glow'));
    m.position.set(x, wingY, T.style === 'airliner' ? -7.4 : 0.2);
    lights.add(m);
  }
  const beacon = new THREE.Mesh(dot, markGlow(new THREE.MeshBasicMaterial({ color: '#ff3040' }), 'glow'));
  beacon.position.set(0, T.style === 'airliner' ? 5.7 : T.style === 'lowwing' ? 2.6 : 3.0, T.style === 'airliner' ? -2 : -4.4);
  lights.add(beacon);
  lights.traverse((o) => { o.userData.noCastShadow = true; });
  group.add(lights);
  return { group, body, prop, blur, beacon, lights, dot };
}

/** Free the per-plane materials (body geometry is shared per type). */
export function disposePlaneModel(m) {
  m.blur?.material.dispose();
  m.lights.traverse((o) => o.material?.dispose());
  m.dot.dispose();
  m.group.removeFromParent();
}

/**
 * A real GLB for a plane (data: T.model = asset id), or null. Kept for when a CC0 plane is found:
 * the file must face +z with its wheels on y = 0; a child named 'prop' spins.
 */
export async function loadPlaneGlb(game, assetId) {
  if (!assetId || !game.assets.url(assetId)) return null;
  try {
    const root = await game.assets.load(assetId);
    const obj = root.clone(true);
    obj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return { obj, prop: obj.getObjectByName('prop') || null };
  } catch {
    return null;
  }
}
