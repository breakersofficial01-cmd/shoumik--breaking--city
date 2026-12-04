// Helicopter models (Roadmap 2 S9). Used only by the helicopters feature.
//
//   buildHeliModel(id, T)      code-built helicopter for type T (data/helicopters.json → types.<id>):
//                              { group, body, rotor, blur, tail, beacon } — rotor / tail spin, blur is
//                              a see-through disc shown when the rotor runs fast
// The real model (T.model = an asset id, e.g. model.heli.utility) comes from
// src/entities/helicopters/glbHeli.js; this code-built one shows until it has loaded, or if it fails.
// Local frame like vehicles: +z = forward (nose), +x = LEFT, y = up, the skids stand on y = 0.
// Plain colours, no real brand, airline, army or police markings.
// 2026-12-04: T.build 'attack' = an army attack helicopter (Shoumik Villa's roof): narrow body with
// a stepped two-seat glass cockpit, stub wings with rocket pods, a chin gun and wheels. The rocket
// pods' mouths are at local [±1.45, 1.2, 1.0] (data/villa.json → arsenal.apache.pods).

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

/** Army attack helicopter body (one geometry, vertex colours). */
function attackGeometry(C) {
  const vb = new VBuilder();
  // Narrow fuselage + tapered nose, belly, the stepped tandem cockpit (gunner in front, pilot behind, higher).
  vb.box({ w: 0.55, tw: 0.45, y0: 0.7, y1: 2.0, z0: -1.8, z1: 2.9, c: C.body });
  vb.box({ w: 0.55, wf: 0.28, tw: 0.45, twf: 0.2, y0: 0.7, y1: 2.0, z0: 2.9, z1: 4.1, tz1: 3.6, c: C.body, skip: 'bk' });
  vb.box({ w: 0.45, y0: 0.6, y1: 0.75, z0: -1.4, z1: 3.4, c: C.dark });
  vb.box({ w: 0.44, tw: 0.3, y0: 2.0, y1: 2.45, z0: 1.7, z1: 3.1, tz1: 2.8, c: C.glass });
  vb.box({ w: 0.46, tw: 0.32, y0: 2.0, y1: 2.75, z0: 0.0, z1: 1.7, tz0: 0.2, c: C.glass });
  vb.box({ w: 0.47, y0: 1.95, y1: 2.05, z0: 0.0, z1: 3.1, c: C.dark, skip: 'bt' });            // canopy frame
  // Engine hump + two engine nacelles on the sides, mast.
  vb.box({ w: 0.5, tw: 0.38, y0: 2.0, y1: 2.65, z0: -1.8, z1: 0.0, c: C.body });
  for (const sx of [1, -1]) {
    vb.box({ x: sx * 0.78, w: 0.26, tw: 0.2, y0: 1.85, y1: 2.45, z0: -1.7, z1: 0.3, c: C.stripe });
    vb.box({ x: sx * 0.78, w: 0.18, y0: 2.0, y1: 2.3, z0: -1.9, z1: -1.7, c: C.dark });         // exhaust
  }
  vb.box({ w: 0.12, y0: 2.65, y1: 3.15, z0: -0.15, z1: 0.15, c: C.dark });
  // Stub wings with two rocket pods each (dark tubes) under them.
  vb.box({ w: 2.0, y0: 1.45, y1: 1.6, z0: -0.3, z1: 0.55, c: C.stripe });
  for (const x of [1.05, 1.75, -1.05, -1.75]) {
    vb.box({ x, w: 0.2, y0: 1.0, y1: 1.42, z0: -0.7, z1: 1.0, c: C.dark });
    vb.box({ x, w: 0.14, y0: 1.08, y1: 1.34, z0: 1.0, z1: 1.06, c: '#0c0d0a' });                // tube mouths
    vb.box({ x, w: 0.04, y0: 1.42, y1: 1.46, z0: -0.2, z1: 0.4, c: C.dark });                    // pylon
  }
  // Chin gun turret + barrel.
  vb.box({ w: 0.22, y0: 0.45, y1: 0.72, z0: 2.9, z1: 3.3, c: C.dark });
  vb.box({ w: 0.05, y0: 0.56, y1: 0.66, z0: 3.3, z1: 4.4, c: '#0c0d0a' });
  // Tail boom, fin with the tail rotor, stabiliser.
  vb.box({ w: 0.32, tw: 0.22, wf: 0.5, twf: 0.38, y0: 1.25, y1: 1.95, z0: -7.0, z1: -1.8, c: C.body });
  vb.box({ w: 0.08, y0: 1.5, y1: 3.5, z0: -7.6, z1: -6.6, tz0: -7.9, tz1: -7.2, c: C.body });
  vb.box({ w: 1.15, y0: 1.55, y1: 1.67, z0: -7.0, z1: -6.4, c: C.body });
  // Wheels: two main legs under the cockpit, a tail wheel.
  for (const sx of [1, -1]) {
    vb.beam([sx * 0.5, 0.85, 1.4], [sx * 0.95, 0.32, 1.4], 0.1, C.dark);
    vb.box({ x: sx * 0.98, w: 0.08, y0: 0.0, y1: 0.56, z0: 1.12, z1: 1.68, c: '#111111' });
  }
  vb.beam([0, 1.3, -6.3], [0, 0.3, -6.4], 0.08, C.dark);
  vb.box({ w: 0.06, y0: 0.0, y1: 0.34, z0: -6.58, z1: -6.24, c: '#111111' });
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
  if (!bodies.has(id)) bodies.set(id, T.build === 'attack' ? attackGeometry(T.colors) : bodyGeometry(T.colors));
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
  if (T.build === 'attack') tail.position.set(0.12, 2.75, -7.35);
  else tail.position.set(0.2, 2.5, -7.0);
  group.add(tail);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), markGlow(new THREE.MeshBasicMaterial({ color: '#ff3040' }), 'glow'));
  beacon.position.set(0, 3.45, -6.9);
  group.add(beacon);
  return { group, body, rotor, blur, tail, beacon };
}

/** Free the helicopter's own materials (geometries are shared). */
export function disposeHeliModel(m) {
  m.blur.material.dispose();
  m.beacon.geometry.dispose();
  m.beacon.material.dispose();
  m.group.removeFromParent();
}
