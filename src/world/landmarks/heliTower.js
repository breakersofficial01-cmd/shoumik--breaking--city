// Roadmap 2 S9 — the helipad tower: a tall glass office tower with two "H" pads on its roof.
// Landmark type 'heliTower' (data/places.json → which blocks; data/landmarks.json → types.heliTower
// = colours, floors, floorHeight). The roof layout (pads, lift doors, walkable deck) comes from
// data/helicopters.json → towers.roof so the helicopters feature (src/features/helicopters/)
// and this builder always agree. Local frame like every landmark: +z = the front, y = up.
//
//   ground   plaza with glowing guide lines to the lobby, lamps
//   tower    x −22…22, z −26…14, two-tone glass with fins and neon floor lines, name sign on top
//   lobby    canopy + glass doors at the front; the LIFT DOOR ring (feature) stands in front of it
//   roof     parapet, two pads (dark disc, yellow ring, white H, green edge lights that glow
//            brighter at night like all neon), the lift room with its door, red beacons
// Colliders: the tower and the lobby (solid on the street; the roof is a separate walkable deck
// handled by the player feature: game.player.deck).

import { FACADE } from '../../assets/proceduralTextures.js';
import { config } from '../../core/config.js';

export const TOWER = { x0: -22, x1: 22, z0: -26, z1: 14 };

/** Roof height of a heliTower in metres above its plot (read by the helicopters feature too). */
export function towerHeight(C) {
  return C.floors * C.floorHeight;
}

/** One helipad: dark disc, yellow ring, white H and edge lights. */
function pad(k, C, cx, cz, r, y) {
  const top = y + 0.24;
  const below = [cx, y - 5, cz];
  k.prism(cx, cz, y, y + 0.22, r, r, 24, C.pad, { cap: true, top: C.pad });
  // The ring as a band lying on the pad: 24 small flat quads (glowing paint).
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2;
    const p = (a, rr) => [cx + Math.cos(a) * rr, top, cz + Math.sin(a) * rr];
    k.quad(p(a0, r * 0.8), p(a0, r * 0.9), p(a1, r * 0.9), p(a1, r * 0.8), C.padRing, { glow: true, inside: below });
  }
  // The H (two legs + the bar), white paint.
  const w = r * 0.12, hh = r * 0.42, hw = r * 0.3;
  const flat = (ax, az, bx, bz) => k.quad([ax, top + 0.01, az], [ax, top + 0.01, bz], [bx, top + 0.01, bz], [bx, top + 0.01, az], C.padMark, { inside: below });
  flat(cx - hw - w, cz - hh, cx - hw + w, cz + hh);
  flat(cx + hw - w, cz - hh, cx + hw + w, cz + hh);
  flat(cx - hw + w, cz - w, cx + hw - w, cz + w);
  // Edge lights (green); neon glows brighter at night.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    k.box(x - 0.18, y + 0.22, z - 0.18, x + 0.18, y + 0.5, z + 0.18, C.padLight, { glow: true, faces: 'nsewt' });
  }
}

export function heliTower(k, { C, sign, site }) {
  const R = config.get('helicopters')?.towers?.roof;
  const uv = sign(site.id);
  const h = towerHeight(C), floors = C.floors, fh = C.floorHeight;
  const { x0, x1, z0, z1 } = TOWER;
  // Plaza + guide lines to the lobby.
  k.ground(-36, z1, 36, 36, C.forecourt);
  for (const x of [-7, 7]) k.ground(x - 0.15, z1 + 7, x + 0.15, 36, C.neon2, 0.06, { glow: true });
  // Two-tone glass: the lower third darker, the rest lighter.
  const low = Math.round(floors / 3);
  k.box(x0, 0, z0, x1, low * fh, z1, C.glass, { tile: FACADE.GLASS, floors: low });
  k.box(x0, low * fh, z0, x1, h, z1, C.glass2, { tile: FACADE.GLASS, floors: floors - low, top: C.roof });
  // Fins on the corners and the middle of each side.
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [0, z1], [0, z0], [x0, (z0 + z1) / 2], [x1, (z0 + z1) / 2]]) {
    k.box(x - 0.3, 0, z - 0.3, x + 0.3, h + 1.2, z + 0.3, C.fin, { flat: true });
  }
  // Neon floor lines every 4 floors.
  for (let f = 4; f < floors; f += 4) k.box(x0 - 0.05, f * fh - 0.1, z0 - 0.05, x1 + 0.05, f * fh + 0.1, z1 + 0.05, C.neon, { glow: true, faces: 'nsew' });
  // Parapet round the roof (low, so the pads are seen from the street) with a neon edge.
  k.box(x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 1.1, z0 + 0.3, C.fin, { flat: true });
  k.box(x0 - 0.3, h, z1 - 0.3, x1 + 0.3, h + 1.1, z1 + 0.3, C.fin, { flat: true });
  k.box(x0 - 0.3, h, z0, x0 + 0.3, h + 1.1, z1, C.fin, { flat: true });
  k.box(x1 - 0.3, h, z0, x1 + 0.3, h + 1.1, z1, C.fin, { flat: true });
  k.box(x0 - 0.35, h + 1.0, z0 - 0.35, x1 + 0.35, h + 1.25, z1 + 0.35, C.neon2, { glow: true, faces: 'nsew' });
  // Pads.
  const r = R?.padRadius || 7.5;
  for (const [px, pz] of R?.pads || [[-10.5, -11], [10.5, -11]]) pad(k, C, px, pz, r, h);
  // Lift room on the roof with its door facing the pads (−z).
  const lz = (R?.deck?.[3] ?? 10.3) + 0.2;
  k.box(-3.6, h, lz, 3.6, h + 3.4, z1 - 0.4, C.podium, { flat: true, top: C.roof });
  k.box(-1.1, h + 0.05, lz - 0.06, 1.1, h + 2.5, lz, C.door, { glow: true, faces: 'n' });
  // Beacons on the four roof corners + a mast.
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) k.box(x - 0.35, h + 1.25, z - 0.35, x + 0.35, h + 1.9, z + 0.35, C.beacon, { glow: true, faces: 'nsewt' });
  k.prism(-17, 8, h, h + 9, 0.2, 0.08, 4, C.fin);
  k.box(-17.35, h + 9, 7.65, -16.65, h + 9.7, 8.35, C.beacon, { glow: true, faces: 'nsewtb' });
  // Lobby: canopy + glass doors.
  k.box(-12, 0, z1, 12, 6, z1 + 1, C.podium, { flat: true, top: C.roof });
  k.box(-13, 6, z1, 13, 6.5, z1 + 6, C.neon2, { glow: true, faces: 'nsewb' });
  k.box(-13, 6.5, z1, 13, 6.7, z1 + 6, C.roof, { flat: true, faces: 't' });
  k.box(-4, 0.1, z1 + 1, 4, 4.8, z1 + 1.06, C.door, { glow: true, faces: 's' });
  for (const s of [-1, 1]) k.prism(s * 12.4, z1 + 5.4, 0, 6, 0.3, 0.3, 6, C.fin);
  // The name on the front (top) and the back, plus a small board over the lobby.
  if (uv) {
    const w = 34, sh = w * uv.aspect, y = h - sh - 2;
    k.box(-w / 2 - 0.5, y - 0.5, z1, w / 2 + 0.5, y + sh + 0.5, z1 + 0.5, C.signBack, { flat: true, faces: 'sewtb' });
    k.sign(uv, -w / 2, z1 + 0.5, w / 2, z1 + 0.5, y, y + sh);
    k.sign(uv, w / 2, z0, -w / 2, z0, y, y + sh, 0.15);
    const wd = 10;
    k.sign(uv, -wd / 2, z1 + 6, wd / 2, z1 + 6, 6.8, 6.8 + wd * uv.aspect, 0.05);
  }
  for (const x of [-30, -18, 18, 30]) k.lamp(x, 31, 5, C.podium, C.neon2);
  k.solid(x0, z0, x1, z1);
  k.solid(-12, z1, 12, z1 + 1);
}
