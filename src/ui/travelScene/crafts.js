// Roadmap 3 C2: the code-built vehicle seen during a trip between cities (travel scene).
// Low-poly on purpose: the trip runs WHILE the next city loads, so it must stay light.
// Forward = -z. Colours: data/travel.json → scene.crafts.
//
//   makeCraft(mode, colors, carColor, night) -> { group, update(dt, t, speed) }
// Roadmap 3 C7: night trips light the windows / lamps (unlit materials in the lights colour).

import * as THREE from 'three';

const lam = (color) => new THREE.MeshLambertMaterial({ color });
let nightLights = false; // set by makeCraft for the craft being built
/** Glass that glows at night (lit cabins), plain glass by day. */
const glassMat = (C) => (nightLights ? new THREE.MeshBasicMaterial({ color: C.lights }) : lam(C.glass));

function add(group, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function plane(C) {
  const g = new THREE.Group();
  const body = lam(C.body), accent = lam(C.accent), dark = lam(C.dark);
  const fus = add(g, new THREE.CylinderGeometry(2, 2, 32, 12), body);
  fus.rotation.x = Math.PI / 2;
  const nose = add(g, new THREE.ConeGeometry(2, 5, 12), body, 0, 0, -18.5);
  nose.rotation.x = -Math.PI / 2;
  const tail = add(g, new THREE.ConeGeometry(2, 6, 12), body, 0, 0.4, 19);
  tail.rotation.x = Math.PI / 2;
  add(g, new THREE.BoxGeometry(34, 0.4, 5), body, 0, -0.6, 1);           // wings
  add(g, new THREE.BoxGeometry(12, 0.3, 3), body, 0, 0.6, 18);            // tailplane
  add(g, new THREE.BoxGeometry(0.4, 6, 4), accent, 0, 3.6, 18.5);          // fin
  add(g, new THREE.BoxGeometry(4.02, 0.5, 30), accent, 0, 0.2, 0);         // stripe
  if (nightLights) add(g, new THREE.BoxGeometry(4.06, 0.3, 24), glassMat(C), 0, 0.9, -1); // lit windows
  for (const sx of [-1, 1]) {
    const e = add(g, new THREE.CylinderGeometry(0.9, 0.9, 4, 10), dark, sx * 7, -1.6, 0);
    e.rotation.x = Math.PI / 2;
  }
  return { group: g, update(dt, t) { g.rotation.z = Math.sin(t * 0.35) * 0.05; g.position.y = Math.sin(t * 0.6) * 0.6; } };
}

function heli(C) {
  const g = new THREE.Group();
  const body = lam(C.accent), dark = lam(C.dark), glass = glassMat(C);
  add(g, new THREE.SphereGeometry(2, 12, 8), body).scale.set(1, 0.9, 1.5);
  add(g, new THREE.SphereGeometry(1.4, 10, 6), glass, 0, 0.3, -1.6).scale.set(1, 0.8, 0.8);
  const boom = add(g, new THREE.CylinderGeometry(0.35, 0.2, 7, 8), body, 0, 0.4, 5.5);
  boom.rotation.x = Math.PI / 2;
  add(g, new THREE.BoxGeometry(0.2, 1.6, 1), body, 0, 1, 9);
  const rotor = new THREE.Group();
  rotor.position.y = 2.2;
  for (let i = 0; i < 2; i++) add(rotor, new THREE.BoxGeometry(11, 0.08, 0.4), dark).rotation.y = i * Math.PI / 2;
  g.add(rotor);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.15, 0.15, 4), dark, sx * 1.2, -2, 0);
  return { group: g, update(dt, t) { rotor.rotation.y += dt * 28; g.rotation.x = -0.08; g.position.y = Math.sin(t * 0.9) * 0.4; } };
}

function train(C) {
  const g = new THREE.Group();
  const body = lam(C.train), roof = lam(C.trainRoof), dark = lam(C.dark), win = glassMat(C);
  const len = 18, gap = 1;
  for (let i = 0; i < 5; i++) {
    const z = i * (len + gap);
    add(g, new THREE.BoxGeometry(3, 3.2, len), i === 0 ? lam(C.accent) : body, 0, 2.3, z);
    add(g, new THREE.BoxGeometry(3.05, 0.5, len - 0.4), roof, 0, 4.1, z);
    add(g, new THREE.BoxGeometry(3.08, 0.8, len - 3), win, 0, 2.8, z);
    add(g, new THREE.BoxGeometry(2.6, 0.6, len - 2), dark, 0, 0.6, z);
  }
  return { group: g, update(dt, t) { g.position.y = Math.sin(t * 9) * 0.02; } };
}

function ship(C) {
  const g = new THREE.Group();
  const hull = lam(C.hull), white = lam(C.body), dark = lam(C.dark), accent = lam(C.accent);
  add(g, new THREE.BoxGeometry(9, 3, 40), hull, 0, 0.5, 0);
  const bow = add(g, new THREE.CylinderGeometry(0.1, 4.5, 3, 4, 1), hull, 0, 0.5, -22);
  bow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  bow.scale.set(1, 1, 0.66);
  add(g, new THREE.BoxGeometry(8, 2.6, 22), white, 0, 3.3, 3);
  add(g, new THREE.BoxGeometry(7, 2.4, 14), white, 0, 5.8, 5);
  add(g, new THREE.BoxGeometry(7.05, 0.7, 13.6), nightLights ? glassMat(C) : dark, 0, 6.2, 5);
  add(g, new THREE.CylinderGeometry(0.9, 1.1, 3.5, 10), accent, 0, 8.5, 9);
  return { group: g, update(dt, t) { g.rotation.z = Math.sin(t * 0.7) * 0.03; g.rotation.x = Math.sin(t * 0.5) * 0.015; g.position.y = Math.sin(t * 0.9) * 0.25; } };
}

function car(C, color) {
  const g = new THREE.Group();
  const paint = lam(color || C.accent), dark = lam(C.dark), glass = lam(C.glass);
  add(g, new THREE.BoxGeometry(1.9, 0.7, 4.4), paint, 0, 0.75, 0);
  add(g, new THREE.BoxGeometry(1.7, 0.6, 2.3), glass, 0, 1.4, 0.2);
  add(g, new THREE.BoxGeometry(1.72, 0.08, 2.1), paint, 0, 1.72, 0.2);
  const wheels = [];
  for (const [x, z] of [[-0.95, -1.4], [0.95, -1.4], [-0.95, 1.4], [0.95, 1.4]]) {
    const w = add(g, new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12), dark, x, 0.38, z);
    w.rotation.z = Math.PI / 2;
    wheels.push(w);
  }
  add(g, new THREE.BoxGeometry(1.6, 0.15, 0.05), new THREE.MeshBasicMaterial({ color: C.lights }), 0, 0.85, 2.21);
  return { group: g, update(dt, t, speed) { for (const w of wheels) w.rotation.x -= (speed * dt) / 0.38; } };
}

const BUILDERS = { plane, heli, train, ship };

/** The model sits in an inner group, so its bobbing never changes the height the trip sets. */
export function makeCraft(mode, colors, carColor = null, night = false) {
  nightLights = !!night;
  const inner = BUILDERS[mode] ? BUILDERS[mode](colors) : car(colors, carColor);
  const group = new THREE.Group();
  group.add(inner.group);
  return { group, update: inner.update };
}
