// The inside of Shoumik Villa's ground floor: living room + dining (front), bedroom (back
// left), study (back right). Built with the landmark Kit (src/world/landmarks/kit.js) in the
// villa's LOCAL space (+z = front door; the room is VILLA_SHELL: x −13…13, z −10…8) into two
// geometries: lit (indoor material that lights itself, so it looks the same day and night) and
// glow (lamps, windows, laptop screen). The TV pictures and the logo frames are separate meshes
// made by the feature (./screens.js), because they show image textures.
//
// Returns { builders, colliders } — colliders in WORLD metres, { camera } = also stops the camera.

import { Kit } from '../../world/landmarks/kit.js';
import { GeoBuilder } from '../../world/geoBuilder.js';
import { VILLA_SHELL } from '../../world/landmarks/villa.js';

const S = VILLA_SHELL;
/** Inner rectangle of the ground floor (local metres). */
export const INNER = { x0: S.x0 + S.wall, x1: S.x1 - S.wall, z0: S.z0 + S.wall, z1: S.z1 - S.wall };
/** The wall between the front rooms and the back rooms, and the doors in it (local metres). */
export const PARTITION = { z: -3, t: 0.1, x: 0, bedDoor: [-2.8, -1.4], studyDoor: [1.4, 2.8], doorTop: 2.3 };
const IN = INNER;
const CEIL = 3.45;

const C = {
  wall: '#f3ead8', wallBed: '#dfe8f0', wallStudy: '#e9efdf', ceiling: '#fbf8f2',
  marble: '#e4ddd2', wood: '#a8774c', woodDark: '#5b3a22', rug: '#8a2b3a', rugBed: '#2f4f6f', rugEdge: '#e8c66a',
  sofa: '#2f3b52', cushion: '#ffb21e', bedFrame: '#4a3020', sheet: '#f4f1ea', blanket: '#3a6ea5', pillow: '#ffffff',
  black: '#15161a', metal: '#9aa1a8', glass: '#cfe8ff', lamp: '#fff1c4', window: '#bfe3ff', leaf: '#2f7d3a', pot: '#c27a4a',
  books: ['#c0392b', '#1e6f9f', '#f1c40f', '#27ae60', '#8e44ad', '#e67e22'], laptop: '#6fd3ff',
};

/** Upright panel from a to b, its visible side facing the local point `to` = [x, z]. */
function face(k, ax, az, bx, bz, y0, y1, hex, to, glow = false) {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  k.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], hex, { inside: [2 * mx - to[0], (y0 + y1) / 2, 2 * mz - to[1]], glow });
}

function floor(k, x0, z0, x1, z1, hex, y = 0.02) {
  k.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], hex, { inside: [(x0 + x1) / 2, y - 1, (z0 + z1) / 2] });
}

/** Inner faces of the outer walls (the landmark only draws the outside), windows, ceiling. */
function shell(k) {
  const { x0, x1, z0, z1 } = IN, P = PARTITION;
  const mid = [(x0 + x1) / 2, (z0 + z1) / 2];
  // Back wall: bedroom half and study half in their own colours.
  face(k, x0, z0, P.x, z0, 0, CEIL, C.wallBed, [x0 + 1, z0 + 1]);
  face(k, P.x, z0, x1, z0, 0, CEIL, C.wallStudy, [x1 - 1, z0 + 1]);
  // Side walls (back part = bedroom / study colours).
  face(k, x0, z0, x0, P.z, 0, CEIL, C.wallBed, [x0 + 1, -6]);
  face(k, x1, z0, x1, P.z, 0, CEIL, C.wallStudy, [x1 - 1, -6]);
  face(k, x0, P.z, x0, z1, 0, CEIL, C.wall, mid);
  face(k, x1, P.z, x1, z1, 0, CEIL, C.wall, mid);
  // Front wall around the door.
  face(k, x0, z1, -S.door, z1, 0, CEIL, C.wall, mid);
  face(k, S.door, z1, x1, z1, 0, CEIL, C.wall, mid);
  face(k, -S.door, z1, S.door, z1, 2.4, CEIL, C.wall, mid);
  // Windows (pale sky glow) matching the ones drawn outside.
  const w = 0.03;
  for (const [a, b] of [[-11, -4], [4, 11]]) face(k, a, z1 - w, b, z1 - w, 0.9, 2.6, C.window, mid, true);
  for (const [a, b] of [[-8, -3], [2, 7]]) {
    face(k, x0 + w, a, x0 + w, b, 0.9, 2.6, C.window, [0, (a + b) / 2], true);
    face(k, x1 - w, a, x1 - w, b, 0.9, 2.6, C.window, [0, (a + b) / 2], true);
  }
  // Floors: marble in front, wood in the back rooms; one ceiling with flat round lights.
  floor(k, x0, P.z, x1, z1, C.marble);
  floor(k, x0, z0, x1, P.z, C.wood);
  k.quad([x0, CEIL, z0], [x1, CEIL, z0], [x1, CEIL, z1], [x0, CEIL, z1], C.ceiling, { inside: [0, CEIL + 1, 0] });
  for (const [x, z] of [[-7, 2.5], [6, 2.5], [-7, -6.5], [6.5, -6.5], [0, 6]]) {
    k.box(x - 0.45, CEIL - 0.06, z - 0.45, x + 0.45, CEIL - 0.01, z + 0.45, C.lamp, { glow: true, faces: 'b' });
  }
}

/** The wall between the front and back rooms with two doorways, both sides; colliders. */
function partition(k, out) {
  const { x0, x1, z0 } = IN, P = PARTITION, a = P.z - P.t, b = P.z + P.t;
  const spans = [[x0, P.bedDoor[0]], [P.bedDoor[1], P.studyDoor[0]], [P.studyDoor[1], x1]];
  for (const [s0, s1] of spans) {
    face(k, s0, b, s1, b, 0, CEIL, C.wall, [(s0 + s1) / 2, b + 1]);
    face(k, s0, a, s1, a, 0, CEIL, s0 >= 0 ? C.wallStudy : C.wallBed, [(s0 + s1) / 2, a - 1]);
    out.push({ x0: s0, z0: a, x1: s1, z1: b, camera: true });
  }
  for (const [d0, d1] of [P.bedDoor, P.studyDoor]) {
    face(k, d0, b, d1, b, P.doorTop, CEIL, C.wall, [(d0 + d1) / 2, b + 1]);
    face(k, d0, a, d1, a, P.doorTop, CEIL, C.wall, [(d0 + d1) / 2, a - 1]);
    k.box(d0, P.doorTop - 0.08, a, d1, P.doorTop, b, C.woodDark, { faces: 'b', flat: true });
    for (const x of [d0, d1]) k.box(x - 0.05, 0, a - 0.01, x + 0.05, P.doorTop, b + 0.01, C.woodDark, { flat: true });
  }
  // Wall between bedroom and study.
  face(k, P.x - P.t, z0, P.x - P.t, a, 0, CEIL, C.wallBed, [-1, -6]);
  face(k, P.x + P.t, z0, P.x + P.t, a, 0, CEIL, C.wallStudy, [1, -6]);
  out.push({ x0: P.x - P.t, z0, x1: P.x + P.t, z1: a, camera: true });
}

function plant(k, x, z, out) {
  k.prism(x, z, 0, 0.55, 0.3, 0.24, 8, C.pot, { cap: true });
  k.prism(x, z, 0.55, 1.6, 0.42, 0.06, 6, C.leaf);
  out.push({ x0: x - 0.3, z0: z - 0.3, x1: x + 0.3, z1: z + 0.3 });
}

/** Bookshelf against a wall: along x (books face +z) or along z (books face −x). */
function bookshelf(k, x0, z0, x1, z1, h, out) {
  k.box(x0, 0, z0, x1, h, z1, C.woodDark, { flat: true });
  const alongX = x1 - x0 > z1 - z0;
  const len = alongX ? x1 - x0 : z1 - z0;
  const facesPlusX = !alongX && x0 < 0; // a shelf on the left wall shows its books to the room (+x)
  for (let y = 0.35, r = 0; y < h - 0.3; y += 0.45, r++) {
    for (let t = 0.08, i = r; t < len - 0.12; t += 0.13, i++) {
      const bh = 0.26 + ((i * 7) % 5) * 0.025, col = C.books[i % C.books.length];
      if (alongX) k.box(x0 + t, y, z1, x0 + t + 0.1, y + bh, z1 + 0.04, col, { flat: true, faces: 'st' });
      else if (facesPlusX) k.box(x1, y, z0 + t, x1 + 0.04, y + bh, z0 + t + 0.1, col, { flat: true, faces: 'et' });
      else k.box(x0 - 0.04, y, z0 + t, x0, y + bh, z0 + t + 0.1, col, { flat: true, faces: 'wt' });
    }
  }
  out.push({ x0, z0, x1, z1 });
}

/** TV set: black frame; the picture is a separate mesh (screens.js). A low cabinet under it. */
function tvSet(k, tv, out) {
  const hw = tv.width / 2 + 0.06, hh = tv.height / 2 + 0.06, f = tv.facing;
  const back = tv.z - f * 0.08, front = tv.z - f * 0.005;
  k.box(tv.x - hw, tv.y - hh, Math.min(back, front), tv.x + hw, tv.y + hh, Math.max(back, front), C.black, { flat: true, faces: 'nsewtb' });
  const c0 = tv.z - f * 0.12, c1 = tv.z + f * 0.4;
  k.box(tv.x - 1.3, 0, Math.min(c0, c1), tv.x + 1.3, 0.5, Math.max(c0, c1), C.woodDark, { flat: true });
  const s0 = tv.z + f * 0.05, s1 = tv.z + f * 0.2;
  k.box(tv.x - 0.6, 0.5, Math.min(s0, s1), tv.x + 0.6, 0.6, Math.max(s0, s1), C.black, { flat: true });
  out.push({ x0: tv.x - 1.3, z0: Math.min(c0, c1), x1: tv.x + 1.3, z1: Math.max(c0, c1) });
}

function living(k, cfg, out) {
  // Rug, sofa facing the TV (its back towards the door), cushions in Breaking School amber.
  k.ground(3.2, -1.6, 8.8, 4.2, C.rugEdge, 0.033);
  k.ground(3.4, -1.4, 8.6, 4.0, C.rug, 0.035);
  k.box(4.4, 0, 1.85, 7.6, 0.45, 2.9, C.sofa, { flat: true });
  k.box(4.4, 0.45, 2.55, 7.6, 1.05, 2.95, C.sofa, { flat: true });
  for (const x of [4.25, 7.75]) k.box(x - 0.18, 0, 1.85, x + 0.18, 0.7, 2.95, C.sofa, { flat: true });
  for (const x of [4.9, 7.1]) k.box(x - 0.25, 0.45, 2.3, x + 0.25, 0.85, 2.5, C.cushion, { flat: true });
  out.push({ x0: 4.1, z0: 2.5, x1: 7.9, z1: 2.95 });
  // Glass coffee table.
  k.box(5.1, 0, -0.2, 6.9, 0.42, 0.8, C.glass, { flat: true });
  out.push({ x0: 5.1, z0: -0.2, x1: 6.9, z1: 0.8 });
  tvSet(k, cfg.tvs.living, out);
  // Dining table with four chairs (left of the door).
  k.box(-9, 0.72, 1.2, -5, 0.8, 3.0, C.wood, { flat: true, faces: 'nsewtb' });
  for (const [x, z] of [[-8.8, 1.3], [-5.2, 1.3], [-8.8, 2.9], [-5.2, 2.9]]) k.box(x - 0.06, 0, z - 0.06, x + 0.06, 0.72, z + 0.06, C.woodDark, { flat: true });
  for (const [x, z] of [[-8, 0.6], [-6, 0.6], [-8, 3.6], [-6, 3.6]]) {
    k.box(x - 0.25, 0.42, z - 0.25, x + 0.25, 0.48, z + 0.25, C.woodDark, { flat: true });
    const bz = z < 2 ? z - 0.25 : z + 0.2;
    k.box(x - 0.25, 0.48, bz, x + 0.25, 1.0, bz + 0.05, C.woodDark, { flat: true });
  }
  out.push({ x0: -9.1, z0: 1.1, x1: -4.9, z1: 3.1 });
  bookshelf(k, IN.x0, -2.6, IN.x0 + 0.4, 0.4, 2.2, out);
  plant(k, IN.x1 - 0.5, IN.z1 - 0.5, out);
  plant(k, IN.x0 + 0.5, IN.z1 - 0.5, out);
  // Shoe rack by the door.
  k.box(-2.6, 0, IN.z1 - 0.35, -1.4, 0.5, IN.z1, C.woodDark, { flat: true });
  out.push({ x0: -2.6, z0: IN.z1 - 0.35, x1: -1.4, z1: IN.z1 });
}

function bedroom(k, cfg, out) {
  const z0 = IN.z0;
  k.ground(-10, -7.2, -4, -4, C.rugBed, 0.035);
  // Double bed: frame, mattress, blanket, two pillows, a tall headboard against the back wall.
  k.box(-8.05, 0, z0, -5.95, 0.4, -7.3, C.bedFrame, { flat: true });
  k.box(-8.0, 0.4, z0 + 0.05, -6.0, 0.62, -7.35, C.sheet, { flat: true });
  k.box(-8.02, 0.62, -8.6, -5.98, 0.68, -7.33, C.blanket, { flat: true });
  for (const x of [-7.5, -6.5]) k.box(x - 0.4, 0.62, z0 + 0.15, x + 0.4, 0.8, z0 + 0.55, C.pillow, { flat: true });
  k.box(-8.15, 0, z0, -5.85, 1.35, z0 + 0.12, C.bedFrame, { flat: true });
  out.push({ x0: -8.05, z0, x1: -5.95, z1: -7.35 });
  // Bedside tables with glowing lamps.
  for (const x of [-8.7, -5.3]) {
    k.box(x - 0.3, 0, z0, x + 0.3, 0.55, z0 + 0.5, C.woodDark, { flat: true });
    k.prism(x, z0 + 0.25, 0.55, 0.75, 0.06, 0.06, 6, C.metal);
    k.prism(x, z0 + 0.25, 0.75, 1.0, 0.18, 0.12, 8, C.lamp, { glow: true, cap: true });
    out.push({ x0: x - 0.3, z0, x1: x + 0.3, z1: z0 + 0.5 });
  }
  // Wardrobe on the left wall, a mirror next to it, the AC unit above the window.
  k.box(IN.x0, 0, -9.2, IN.x0 + 0.65, 2.4, -7.2, C.wood, { flat: true });
  out.push({ x0: IN.x0, z0: -9.2, x1: IN.x0 + 0.65, z1: -7.2 });
  k.box(IN.x0, 0.6, -6.6, IN.x0 + 0.04, 2.1, -5.8, C.glass, { glow: true, faces: 'e' });
  k.box(IN.x0, 2.75, -7.0, IN.x0 + 0.25, 3.05, -5.4, '#f4f4f0', { flat: true });
  tvSet(k, cfg.tvs.bedroom, out);
  plant(k, -1.0, z0 + 0.5, out);
}

function study(k, out) {
  const z0 = IN.z0;
  // Desk with a laptop (glowing screen) and a chair, bookshelf on the right wall.
  k.box(7.4, 0.74, z0, 10.6, 0.8, z0 + 0.8, C.wood, { flat: true, faces: 'nsewtb' });
  for (const x of [7.5, 10.5]) k.box(x - 0.05, 0, z0 + 0.05, x + 0.05, 0.74, z0 + 0.75, C.woodDark, { flat: true });
  k.box(8.6, 0.8, z0 + 0.25, 9.4, 0.82, z0 + 0.65, C.metal, { flat: true });
  k.quad([8.6, 0.82, z0 + 0.25], [9.4, 0.82, z0 + 0.25], [9.4, 1.32, z0 + 0.12], [8.6, 1.32, z0 + 0.12], C.laptop, { glow: true, inside: [9, 1, z0 - 1] });
  out.push({ x0: 7.4, z0, x1: 10.6, z1: z0 + 0.8 });
  k.box(8.7, 0.45, z0 + 1.1, 9.3, 0.5, z0 + 1.7, C.black, { flat: true });
  k.box(8.7, 0.5, z0 + 1.65, 9.3, 1.1, z0 + 1.72, C.black, { flat: true });
  bookshelf(k, IN.x1 - 0.4, -8.8, IN.x1, -4.2, 2.3, out);
  plant(k, 1.0, z0 + 0.5, out);
}

/**
 * Build the inside.
 * @param {{cx:number, cz:number, y:number, angle:number}} site  the landmark site (world placement)
 * @param {object} cfg  data/villa.json
 */
export function buildInterior(site, cfg) {
  const builders = { lit: new GeoBuilder(), glow: new GeoBuilder(), sign: new GeoBuilder() };
  const k = new Kit(builders, site);
  const local = [];
  shell(k);
  partition(k, local);
  living(k, cfg, local);
  bedroom(k, cfg, local);
  study(k, local);
  // Local rectangles → world (the kit turns them with the site).
  for (const c of local) k.solid(c.x0, c.z0, c.x1, c.z1, !!c.camera);
  return { builders, colliders: k.colliders };
}
