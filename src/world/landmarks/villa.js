// Shoumik Villa (owner request 2026-12-01): Shoumik's own two-storey house by Dhanmondi Lake.
// Only the OUTSIDE is built here: the house walls, porch, balcony, roof with a water tank, the
// garden, the boundary wall with its gate and the name plate. What is inside (rooms, bed,
// sofa, TVs) is built by the villa feature (src/features/villa/), which also does resting,
// sleeping and the in-game YouTube TV.
//
// Local space like every landmark: +z = front (the gate side), plot −38…38.
// The ground floor is a real, hollow room: the walls are thin colliders with a door gap in the
// middle of the front, so Shoumik can walk in. VILLA_SHELL / VILLA_YARD are shared with the feature.

import { FACADE } from '../../assets/proceduralTextures.js';

/** The ground-floor room (local metres). Read by src/features/villa/ (change both together). */
export const VILLA_SHELL = { x0: -13, x1: 13, z0: -10, z1: 8, height: 3.6, wall: 0.3, door: 0.9, upper: 3.4 };

/** Boundary wall: half size of the square, height, half width of the gate gap (local metres). */
export const VILLA_YARD = { half: 35.5, height: 1.9, gate: 3.2 };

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
  const U0 = H + 0.25, U1 = U0 + upper;
  k.box(x0 + 0.4, U0, z0 + 0.4, x1 - 0.4, U1, z1 - 1.6, C.wall2, { faces: 'nsewt', tile: FACADE.RESIDENTIAL, floors: 1, bay: 3.6, top: C.roof });
  // Front balcony over the porch with a railing.
  k.box(-7, U0 - 0.25, z1 - 1.6, 7, U0, z1 + 2.2, C.trim, { faces: 'nsewtb', flat: true });
  for (const [ax, az, bx, bz] of [[-7, z1 + 2.2, 7, z1 + 2.2], [-7, z1 - 1.6, -7, z1 + 2.2], [7, z1 + 2.2, 7, z1 - 1.6]]) {
    k.beam([ax, U0 + 1.05, az], [bx, U0 + 1.05, bz], 0.08, C.rail);
  }
  for (let x = -7; x <= 7.01; x += 0.7) k.beam([x, U0, z1 + 2.2], [x, U0 + 1.05, z1 + 2.2], 0.04, C.rail);
  // Roof: parapet, a black plastic water tank on a stand (every Dhaka roof has one), a dish.
  k.box(x0 + 0.4, U1, z0 + 0.4, x1 - 0.4, U1 + 0.9, z1 - 1.6, C.trim, { faces: 'nsew', flat: true });
  k.box(-9, U1, -6, -7, U1 + 0.6, -4, C.trim, { flat: true });
  k.prism(-8, -5, U1 + 0.6, U1 + 2.4, 0.9, 0.9, 10, C.tank, { cap: true });
  k.prism(8, -4, U1, U1 + 1.1, 0.05, 0.05, 4, C.rail);
  k.dome(8, -4, U1 + 1.1, 0.5, 0.18, 8, 2, '#e8e8e8');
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
  seg(half, half, half, -half);
  seg(half, -half, -half, -half);
  seg(-half, -half, -half, half);
  k.solid(-half, half - 0.2, -gate, half + 0.2);
  k.solid(gate, half - 0.2, half, half + 0.2);
  k.solid(half - 0.2, -half, half + 0.2, half);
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
  garden(k, C, sign, site);
}
