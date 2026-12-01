// Helicopter models (Roadmap 2 S9). Used only by the helicopters feature.
//
//   buildHeliModel(id, T)      code-built helicopter for type T (data/helicopters.json → types.<id>):
//                              { group, body, rotor, blur, tail, beacon } — rotor / tail spin, blur is
//                              a see-through disc shown when the rotor runs fast
//   loadHeliGlb(game, T)       Promise<Object3D|null>: a CC0 GLB body from the asset registry when
//                              T.model is an asset id that exists in data/assets.json (null otherwise)
// Local frame like vehicles: +z = forward (nose), +x = LEFT, y = up, the skids stand on y = 0.
// Plain colours, no real brand, airline, army or police markings.

import * as THREE from 'three';
import { VBuilder } from '../../entities/vehicles/shapes.js';
import { markGlow } from '../../world/graphics/glow.js';

const bodies = new Map(); // type id → body geometry (shared by every helicopter of that type)
let rotorGeo = null;
let tailGeo = null;
let blurGeo = null;
let material = null;

/** Body: cabin, nose, windows, tail boom, fin, skids (one geometry, vertex colours). */
function bodyGeometry(C) {
  const vb = new VBuilder();
  // Cabin (narrower roof) and the glass nose.
  vb.box({ w: 1.05, tw: 0.8, y0: 0.55, y1: 2.35, z0: -1.6, z1: 1.3, c: C.body });
  vb.box({ w: 1.05, wf: 0.55, tw: 0.8, twf: 0.25, y0: 0.55, y1: 2.35, z0: 1.3, z1: 2.9, tz1: 2.2, c: C.glass, skip: 'bk' });
  vb.box({ w: 1.06, y0: 1.05, y1: 1.3, z0: -1.6, z1: 1.3, c: C.stripe, skip: 'bt' });             // stripe
  vb.box({ w: 1.07, tw: 0.82, y0: 1.5, y1: 2.15, z0: -0.9, z1: 1.2, c: C.glass, skip: 'bkft' }); // side windows
  vb.box({ w: 0.75, y0: 0.4, y1: 0.6, z0: -1.4, z1: 2.2, c: C.dark });                           // belly
  // Engine hump + mast.
  vb.box({ w: 0.6, tw: 0.45, y0: 2.35, y1: 2.85, z0: -1.4, z1: 0.6, c: C.body });
  vb.box({ w: 0.12, y0: 2.85, y1: 3.15, z0: -0.15, z1: 0.15, c: C.dark });
  // Tail boom (tapers towards the back), fin, stabiliser.
  vb.box({ w: 0.3, tw: 0.24, wf: 0.5, twf: 0.42, y0: 1.5, y1: 2.15, z0: -6.6, z1: -1.6, c: C.body });
  vb.box({ w: 0.33, wf: 0.52, y0: 1.75, y1: 1.92, z0: -6.4, z1: -1.6, c: C.stripe, skip: 'bt' });
  vb.box({ w: 0.08, y0: 1.7, y1: 3.4, z0: -7.2, z1: -6.2, tz0: -7.5, tz1: -6.9, c: C.body });
  vb.box({ w: 1.3, y0: 1.75, y1: 1.88, z0: -6.0, z1: -5.4, c: C.body });
  // Skids + struts.
  for (const s of [1, -1]) {
    vb.beam([s * 1.05, 0.06, -1.9], [s * 1.05, 0.06, 2.0], 0.12, C.dark);
    vb.beam([s * 1.05, 0.06, 2.0], [s * 1.05, 0.3, 2.35], 0.12, C.dark);
    vb.beam([s * 1.05, 0.06, -1.1], [s * 0.7, 0.55, -1.1], 0.1, C.dark);
    vb.beam([s * 1.05, 0.06, 1.1], [s * 0.7, 0.55, 1.1], 0.1, C.dark);
  }
  return vb.build();
}

function shared() {
  if (material) return;
  material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 });
  const r = new VBuilder();
  r.beam([-5.4, 0, 0], [5.4, 0, 0], 0.1, '#16181b');
  r.beam([0, 0, -5.4], [0, 0, 5.4], 0.1, '#16181b');
  r.box({ w: 0.25, y0: -0.05, y1: 0.15, z0: -0.25, z1: 0.25, c: '#2a2d31' });
  rotorGeo = r.build();
  const t = new VBuilder();
  t.beam([0, -0.75, 0], [0, 0.75, 0], 0.08, '#16181b');
  tailGeo = t.build();
  blurGeo = new THREE.CircleGeometry(5.4, 28).rotateX(-Math.PI / 2);
}

/** A code-built helicopter for type `id`. */
export function buildHeliModel(id, T) {
  shared();
  if (!bodies.has(id)) bodies.set(id, bodyGeometry(T.colors));
  const group = new THREE.Group();
  group.name = `helicopter-${id}`;
  group.rotation.order = 'YXZ';
  const body = new THREE.Mesh(bodies.get(id), material);
  body.castShadow = true;
  group.add(body);
  const rotor = new THREE.Mesh(rotorGeo, material);
  rotor.position.set(0, 3.15, 0);
  rotor.castShadow = true;
  group.add(rotor);
  const blur = new THREE.Mesh(blurGeo, new THREE.MeshBasicMaterial({ color: T.colors.rotor, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  blur.position.set(0, 3.17, 0);
  blur.userData.noCastShadow = true;
  blur.visible = false;
  group.add(blur);
  const tail = new THREE.Mesh(tailGeo, material);
  tail.position.set(0.2, 2.5, -7.0);
  group.add(tail);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), markGlow(new THREE.MeshBasicMaterial({ color: '#ff3040' }), 'glow'));
  beacon.position.set(0, 3.45, -6.9);
  group.add(beacon);
  return { group, body, rotor, blur, tail, beacon };
}

/** A GLB body (fitted to T.modelLength metres), if the type names an asset id that exists. */
export async function loadHeliGlb(game, T) {
  if (!T.model || !game.assets.url(T.model)) return null;
  try {
    const root = await game.assets.load(T.model);
    const obj = root.clone(true);
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const k = (T.modelLength || 10) / Math.max(size.x, size.z, 0.01);
    obj.scale.setScalar(k);
    obj.position.y = -box.min.y * k;
    obj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return obj;
  } catch {
    return null;
  }
}

/** Free the helicopter's own materials (geometries are shared). */
export function disposeHeliModel(m) {
  m.blur.material.dispose();
  m.beacon.geometry.dispose();
  m.beacon.material.dispose();
  m.group.removeFromParent();
}
