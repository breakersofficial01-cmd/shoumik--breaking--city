// Shoumik Villa (owner request 2026-12-01): Shoumik's own house by Dhanmondi Lake.
// Owner request 2026-12-04: it is now a big multi-storey building (VILLA_TOWER.floors upper
// floors) with a HELIPAD on the roof where his army attack helicopter waits (pads, lift room and
// lift rings: VILLA_ROOF, used by the helicopters feature like a helipad tower), a LIFT door on the
// right side of the house (E = up to the roof), and a GARAGE in the right of the yard with a wide
// side gate in the boundary wall, where his tank stands (VILLA_GARAGE, used by the arsenal feature).
// Only the OUTSIDE is built here: the house walls, porch, balcony, floors, roof with the helipad,
// the garden, the garage, the boundary wall with its gates and the name plate. What is inside (rooms, bed,
// sofa, TVs) is built by the villa feature (src/features/villa/), which also does resting,
// sleeping and the in-game YouTube TV.
//
// Local space like every landmark: +z = front (the gate side), plot −38…38.
// The ground floor is a real, hollow room: the walls are thin colliders with a door gap in the
// middle of the front, so Shoumik can walk in. VILLA_SHELL / VILLA_YARD are shared with the feature.

import { FACADE } from '../../assets/proceduralTextures.js';

/** The ground-floor room (local metres). Read by src/features/villa/ (change both together). */
export const VILLA_SHELL = { x0: -13, x1: 13, z0: -10, z1: 8, height: 3.6, wall: 0.3, door: 0.9, upper: 3.4 };

/** Boundary wall: half size of the square, height, half width of the gate gap (local metres).
 *  sideGate = the wide gap in the RIGHT wall (x = +half) by the garage, z0…z1 (2026-12-04). */
export const VILLA_YARD = { half: 35.5, height: 1.9, gate: 3.2, sideGate: [-12, 0] };

/** 2026-12-04: how many floors stand on top of the ground floor (each VILLA_SHELL.upper tall). */
export const VILLA_TOWER = { floors: 7, band: '#fbf8f1' };

/** Height of the roof (the helipad deck) above the plot's ground. */
export function villaRoofHeight() {
  return VILLA_SHELL.height + 0.25 + VILLA_SHELL.upper * VILLA_TOWER.floors;
}

/**
 * The roof helipad (local metres, read by src/features/helicopters/towers.js). deck = where he can
 * walk (inside the parapet), pads[0] = his attack helicopter, pads[1] = where a helicopter he bought
 * waits, liftRoom = the little lift house on the roof, liftRoof / liftStreet = the lift door rings
 * on the roof and outside the right wall of the house.
 */
export const VILLA_ROOF = {
  deck: [-12.4, -9.4, 12.4, 6.2],
  pads: [[5.5, -1.5], [-5.5, 2.5]],
  padRadius: 4.6,
  liftRoom: [-12.4, -9.4, -7.6, -6.2],
  liftRoof: [-10, -5.1],
  liftStreet: [14.2, 5],
  liftDoor: [4.2, 5.8],     // z range of the lift door on the right wall (x = VILLA_SHELL.x1)
};

/** The garage (local metres): its door is in the +x wall (towards the side gate), z = door[0…1]. */
export const VILLA_GARAGE = { x0: 15, x1: 29, z0: -15, z1: 2, height: 5.4, wall: 0.3, door: [-11, -1], tank: { x: 21.5, z: -6, heading: Math.PI / 2 } };

function house(k, C) {
  const { x0, x1, z0, z1, height: H, wall, door, upper } = VILLA_SHELL;
  // Ground floor: back and sides as one box without its front, the front cut around the door.
  k.box(x0, 0, z0, x1, H, z1, C.wall, { faces: 'new', grad: 0.85 });
  k.wall(x0, z1, -door, z1, 0, H, C.wall);
  k.wall(door, z1, x1, z1, 0, H, C.wall);
  k.wall(-door, z1, door, z1, 2.4, H, C.wall);
  // Door frame (the wall thickness, seen while walking through).
  k.quad([-door, 0, z1], [-door, 0, z1 - wall], [-door, 2.4, z1 - wall], [-door, 2.4, z1], C.trim, { inside: [-door - 1, 1.2, z1 - wall / 2] });
  k.quad([door, 0, z1 - wall], [door, 0, z1], [door, 2.4, z1], [door, 2.4, z1 - wall], C.trim, { inside: [door + 1, 1.2, z1 - wall / 2] });
  k.quad([-door, 2.4, z1], [door, 2.4, z1], [door, 2.4, z1 - wall], [-door, 2.4, z1 - wall], C.trim, { inside: [0, 3, z1 - wall / 2] });
  // Big windows on the front and the sides: unlit (glow builder) warm glass, so from the street
  // they read as lit rooms day and night.
  const win = (ax, az, bx, bz) => k.wall(ax, az, bx, bz, 0.9, 2.6, C.window, { glow: true });
  const out = 0.02;
  for (const [a, b] of [[-11, -4], [4, 11]]) win(a, z1 + out, b, z1 + out);
  for (const [a, b] of [[-8, -3], [2, 7]]) { win(x0 - out, a, x0 - out, b); win(x1 + out, b, x1 + out, a); }
  // A white band between the floors, then the upper floor (only seen from outside).
  k.box(x0 - 0.15, H - 0.05, z0 - 0.15, x1 + 0.15, H + 0.25, z1 + 0.15, C.trim, { faces: 'nsewtb', flat: true });
  const U0 = H + 0.25, U1 = U0 + upper * VILLA_TOWER.floors;
  k.box(x0 + 0.4, U0, z0 + 0.4, x1 - 0.4, U1, z1 - 1.6, C.wall2, { faces: 'nsewt', tile: FACADE.RESIDENTIAL, floors: VILLA_TOWER.floors, bay: 3.6, top: C.roof });
  // A white band at every floor line, so it reads as a tall building from the street.
  for (let f = 1; f < VILLA_TOWER.floors; f++) {
    const y = U0 + upper * f;
    k.box(x0 + 0.3, y - 0.12, z0 + 0.3, x1 - 0.3, y + 0.12, z1 - 1.5, VILLA_TOWER.band, { faces: 'nsewtb', flat: true });
  }
  // Front balcony over the porch with a railing.
  k.box(-7, U0 - 0.25, z1 - 1.6, 7, U0, z1 + 2.2, C.trim, { faces: 'nsewtb', flat: true });
  for (const [ax, az, bx, bz] of [[-7, z1 + 2.2, 7, z1 + 2.2], [-7, z1 - 1.6, -7, z1 + 2.2], [7, z1 + 2.2, 7, z1 - 1.6]]) {
    k.beam([ax, U0 + 1.05, az], [bx, U0 + 1.05, bz], 0.08, C.rail);
  }
  for (let x = -7; x <= 7.01; x += 0.7) k.beam([x, U0, z1 + 2.2], [x, U0 + 1.05, z1 + 2.2], 0.04, C.rail);
  // Roof: parapet, the helipad, the lift house with the water tank on top, a dish.
  k.box(x0 + 0.4, U1, z0 + 0.4, x1 - 0.4, U1 + 0.9, z1 - 1.6, C.trim, { faces: 'nsew', flat: true });
  helipad(k, C, U1);
  k.prism(11.2, -8.4, U1, U1 + 1.1, 0.05, 0.05, 4, C.rail);
  k.dome(11.2, -8.4, U1 + 1.1, 0.5, 0.18, 8, 2, '#e8e8e8');
  liftShaft(k, C, U1);
  // Split-AC outdoor units on the side walls.
  for (const z of [-6, 3]) {
    k.box(x1, 2.0, z - 0.45, x1 + 0.35, 2.6, z + 0.45, '#e6e6e2', { flat: true });
    k.box(x0 - 0.35, 2.0, z - 0.45, x0, 2.6, z + 0.45, '#e6e6e2', { flat: true });
  }
  // Colliders: four thin walls with a gap for the door.
  k.solid(x0, z0, x1, z0 + wall);
  k.solid(x0, z0, x0 + wall, z1);
  k.solid(x1 - wall, z0, x1, z1);
  k.solid(x0, z1 - wall, -door, z1);
  k.solid(door, z1 - wall, x1, z1);
}

/** 2026-12-04: two painted H pads on the roof, red-and-white warning lights on the corners. */
function helipad(k, C, U1) {
  const R = VILLA_ROOF;
  for (const [px, pz] of R.pads) {
    k.prism(px, pz, U1, U1 + 0.03, R.padRadius, R.padRadius, 28, C.padRing || '#ffd23a');
    k.prism(px, pz, U1, U1 + 0.05, R.padRadius - 0.45, R.padRadius - 0.45, 28, C.pad || '#3b3f45');
    const mark = C.padMark || '#ffffff';
    k.box(px - 1.5, U1 + 0.05, pz - 1.9, px - 0.9, U1 + 0.07, pz + 1.9, mark, { faces: 't', flat: true });
    k.box(px + 0.9, U1 + 0.05, pz - 1.9, px + 1.5, U1 + 0.07, pz + 1.9, mark, { faces: 't', flat: true });
    k.box(px - 0.9, U1 + 0.05, pz - 0.3, px + 0.9, U1 + 0.07, pz + 0.3, mark, { faces: 't', flat: true });
  }
  const [dx0, dz0, dx1, dz1] = R.deck;
  for (const [x, z] of [[dx0, dz0], [dx1, dz0], [dx0, dz1], [dx1, dz1]]) {
    k.box(x - 0.15, U1 + 0.9, z - 0.15, x + 0.15, U1 + 1.2, z + 0.15, '#ff3a3a', { glow: true, faces: 'nsewt' });
  }
}

/** 2026-12-04: the lift — a door on the right wall of the house and the lift house on the roof. */
function liftShaft(k, C, U1) {
  const R = VILLA_ROOF;
  const [a, b] = R.liftDoor, x = VILLA_SHELL.x1;
  // Street door: a steel door in a frame, a glowing "lift" light over it.
  k.wall(x + 0.03, b, x + 0.03, a, 0, 2.6, C.liftDoor || '#9aa3ad', { flat: true });
  k.beam([x + 0.06, 0, (a + b) / 2], [x + 0.06, 2.6, (a + b) / 2], 0.04, C.rail);
  k.box(x, 2.6, a - 0.15, x + 0.12, 2.9, b + 0.15, C.trim, { flat: true });
  k.box(x + 0.02, 2.95, (a + b) / 2 - 0.35, x + 0.14, 3.2, (a + b) / 2 + 0.35, '#7dfcff', { glow: true, faces: 'e' });
  // Roof: the lift house (door facing the pads) with the water tank on top.
  const [l0, m0, l1, m1] = R.liftRoom;
  k.box(l0, U1, m0, l1, U1 + 3, m1, C.trim, { flat: true, top: C.roof });
  const mid = (l0 + l1) / 2;
  k.wall(mid - 0.8, m1 + 0.03, mid + 0.8, m1 + 0.03, U1, U1 + 2.3, C.liftDoor || '#9aa3ad', { flat: true });
  k.box(mid - 0.35, U1 + 2.4, m1, mid + 0.35, U1 + 2.65, m1 + 0.12, '#7dfcff', { glow: true, faces: 's' });
  k.prism(l0 + 1.4, m0 + 1.6, U1 + 3, U1 + 4.6, 0.9, 0.9, 10, C.tank, { cap: true });
}

/** 2026-12-04: the garage in the right of the yard: open door towards the side gate. */
function garage(k, C) {
  const G = VILLA_GARAGE, w = G.wall, [d0, d1] = G.door;
  const col = C.garage || C.wall;
  // Back (−z), front (+z) and left (−x) walls, the +x wall cut around the wide door.
  k.box(G.x0, 0, G.z0, G.x1, G.height, G.z0 + w, col, { faces: 'nsewt', flat: true, top: C.roof });
  k.box(G.x0, 0, G.z1 - w, G.x1, G.height, G.z1, col, { faces: 'nsewt', flat: true, top: C.roof });
  k.box(G.x0, 0, G.z0, G.x0 + w, G.height, G.z1, col, { faces: 'nsewt', flat: true, top: C.roof });
  k.box(G.x1 - w, 0, G.z0, G.x1, G.height, d0, col, { faces: 'nsewt', flat: true, top: C.roof });
  k.box(G.x1 - w, 0, d1, G.x1, G.height, G.z1, col, { faces: 'nsewt', flat: true, top: C.roof });
  k.box(G.x1 - w, 4.4, d0, G.x1, G.height, d1, col, { faces: 'nsewtb', flat: true });
  // Flat roof slab, a rolled-up shutter over the door, a concrete floor and yellow parking lines.
  k.box(G.x0 - 0.2, G.height, G.z0 - 0.2, G.x1 + 0.2, G.height + 0.3, G.z1 + 0.2, C.trim, { faces: 'nsewtb', flat: true });
  k.box(G.x1 - 0.1, 4.0, d0, G.x1 + 0.35, 4.4, d1, C.rail, { faces: 'nsewtb', flat: true });
  k.ground(G.x0 + w, G.z0 + w, G.x1, G.z1 - w, C.garageFloor || '#8d8a84', 0.04);
  for (const z of [G.tank.z - 2.4, G.tank.z + 2.4]) k.ground(G.x0 + 1, z - 0.08, G.x1 - 0.5, z + 0.08, '#ffd23a', 0.05);
  // Lamps inside (glowing strips under the roof) and a concrete drive out to the side gate.
  k.box(G.x0 + 2, G.height - 0.12, G.tank.z - 0.2, G.x1 - 2, G.height - 0.02, G.tank.z + 0.2, '#fff4d0', { glow: true, faces: 'b' });
  k.ground(G.x1, d0, VILLA_YARD.half, d1, C.path, 0.05);
  // Walls you cannot walk / drive through.
  k.solid(G.x0, G.z0, G.x1, G.z0 + w);
  k.solid(G.x0, G.z1 - w, G.x1, G.z1);
  k.solid(G.x0, G.z0, G.x0 + w, G.z1);
  k.solid(G.x1 - w, G.z0, G.x1, d0);
  k.solid(G.x1 - w, d1, G.x1, G.z1);
}

function porch(k, C) {
  const z1 = VILLA_SHELL.z1;
  // Two white pillars hold the balcony; a paved landing in front of the door.
  for (const s of [-1, 1]) {
    k.prism(s * 6.5, z1 + 1.8, 0, VILLA_SHELL.height + 0.25, 0.22, 0.22, 8, C.trim);
    k.solid(s * 6.5 - 0.25, z1 + 1.55, s * 6.5 + 0.25, z1 + 2.05, false);
  }
  k.ground(-2.2, z1, 2.2, z1 + 2.6, C.step, 0.04);
  // A warm lamp over the door.
  k.box(-0.25, 2.55, z1 + 0.02, 0.25, 2.85, z1 + 0.25, C.lamp, { glow: true, faces: 'nsewb' });
}

function garden(k, C, sign, site) {
  const { half, height: WH, gate } = VILLA_YARD;
  const z1 = VILLA_SHELL.z1;
  // Lawn inside the wall (four strips around the house, never under its floor), a paved path
  // from the gate to the door, a paved car space.
  const H = VILLA_SHELL;
  k.ground(-half, -half, half, H.z0, C.lawn, 0.03);
  k.ground(-half, H.z1, half, half, C.lawn, 0.03);
  k.ground(-half, H.z0, H.x0, H.z1, C.lawn, 0.03);
  k.ground(H.x1, H.z0, half, H.z1, C.lawn, 0.03);
  k.ground(-2.2, z1 + 2.6, 2.2, half, C.path, 0.05);
  k.ground(-half + 1, z1 + 4, -16, half - 1, C.path, 0.05);
  // Flower beds along the house front.
  for (const [x0, x1] of [[-12.5, -3], [3, 12.5]]) {
    k.box(x0, 0, z1 + 0.3, x1, 0.25, z1 + 1.3, C.bedEdge, { flat: true });
    let i = 0;
    for (let x = x0 + 0.5; x < x1; x += 1.1) k.prism(x, z1 + 0.8, 0.25, 0.75, 0.32, 0.12, 6, C.flowers[i++ % C.flowers.length]);
  }
  // Bushes and small garden lamps along the path.
  for (let z = z1 + 6; z < half - 3; z += 4) {
    for (const s of [-1, 1]) {
      k.prism(s * 2.9, z, 0, 0.5, 0.35, 0.25, 6, C.bush);
      k.lamp(s * 3.2, z + 2, 1.1, C.rail, C.lamp);
    }
  }
  // A little gazebo by the lake side (back left).
  k.box(-30, 0, -30, -22, 0.15, -22, C.step, { flat: true });
  for (const [x, z] of [[-29.6, -29.6], [-22.4, -29.6], [-29.6, -22.4], [-22.4, -22.4]]) k.prism(x, z, 0.15, 2.8, 0.12, 0.12, 6, C.trim);
  k.frustum(-30.5, -30.5, -21.5, -21.5, 2.8, 4.2, 4.4, C.roofTile);
  // Boundary wall (seen from both sides) with a gap for the gate, two pillars with lamps.
  const seg = (ax, az, bx, bz) => {
    k.wall(ax, az, bx, bz, 0, WH, C.yardWall, { flat: true });
    k.wall(bx, bz, ax, az, 0, WH, C.yardWall, { flat: true });
  };
  seg(-half, half, -gate, half);
  seg(gate, half, half, half);
  const [s0, s1] = VILLA_YARD.sideGate;   // 2026-12-04: the wide side gate by the garage
  seg(half, half, half, s1);
  seg(half, s0, half, -half);
  seg(half, -half, -half, -half);
  seg(-half, -half, -half, half);
  k.solid(-half, half - 0.2, -gate, half + 0.2);
  k.solid(gate, half - 0.2, half, half + 0.2);
  k.solid(half - 0.2, s1, half + 0.2, half);
  k.solid(half - 0.2, -half, half + 0.2, s0);
  for (const z of [s0 - 0.45, s1 + 0.45]) {
    k.box(half - 0.45, 0, z - 0.45, half + 0.45, 2.5, z + 0.45, C.pillar, { flat: true });
    k.box(half - 0.3, 2.5, z - 0.3, half + 0.3, 2.9, z + 0.3, C.lamp, { glow: true, faces: 'nsewt' });
    k.solid(half - 0.45, z - 0.45, half + 0.45, z + 0.45);
  }
  k.solid(-half, -half - 0.2, half, -half + 0.2);
  k.solid(-half - 0.2, -half, -half + 0.2, half);
  for (const s of [-1, 1]) {
    const x = s * (gate + 0.4);
    k.box(x - 0.45, 0, half - 0.45, x + 0.45, 2.5, half + 0.45, C.pillar, { flat: true });
    k.box(x - 0.3, 2.5, half - 0.3, x + 0.3, 2.9, half + 0.3, C.lamp, { glow: true, faces: 'nsewt' });
    k.solid(x - 0.45, half - 0.45, x + 0.45, half + 0.45);
  }
  // Name plate ("Shoumik Villa", from the sign atlas) on the wall right of the gate. The Breaking
  // School logo plate on the left of the gate is added by the feature (it is an image texture).
  const uv = sign(site.id);
  if (uv) {
    const w = 5.2, h = w * uv.aspect, x = gate + 1.6;
    k.box(x - 0.15, 0.3, half, x + w + 0.15, 0.6 + h, half + 0.08, C.signBack, { flat: true });
    k.sign(uv, x, half + 0.08, x + w, half + 0.08, 0.45, 0.45 + h, 0.02);
  }
}

/** Builder (src/world/landmarks/index.js → BUILDERS.shoumikVilla). */
export function villa(k, { C, sign, site }) {
  house(k, C);
  porch(k, C);
  garage(k, C);
  garden(k, C, sign, site);
}
