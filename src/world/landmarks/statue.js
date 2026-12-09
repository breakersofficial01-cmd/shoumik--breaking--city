// Roadmap 3 C5 — Shoumik City's harbour statue (landmark type 'statue'), fully original:
// a robed figure in a graduation cap who raises a glowing OPEN BOOK in the right hand and holds
// a scroll in the left, standing on a tall granite pedestal inside a star-shaped stone base,
// on a round rocky island in the harbour. Copper-green "patina" colours.
//
// Place it with a free spot instead of a block (data/cities/city2/places.json):
//   "landmark": { "type": "statue", "at": [6.5, 18.3], "facing": "N" }
// Local frame like every landmark: +z = the front (facing), y = up from the site (y 0 for an
// `at` site; ctx.waterY = the water level). Sizes and colours: data/landmarks.json →
// types.statue (scale multiplies the pedestal and figure; island / base in metres). Boats cannot
// cross the island: its square is in data/cities/city2/boats.json → blocked.
// Called from ./index.js (BUILDERS).

const TAU = Math.PI * 2;

export function statue(k, { C, sign, site, waterY }) {
  const S = C.scale ?? 1;
  const R = C.islandRadius ?? 44;
  const top = C.islandHeight ?? 1.6;
  // Rocky island: a wide skirt below the water, a grass top and a stone walk around the base.
  k.prism(0, 0, waterY - 4, top, R + 4, R, 20, C.rock, { cap: true, top: C.grass });
  k.prism(0, 0, top, top + 0.05, 27, 27, 20, C.walk, { cap: true, top: C.walk });
  // Star-shaped fort base: a square and a diamond of stone walls.
  const B = C.baseRadius ?? 21, bh = top + (C.baseHeight ?? 6.5);
  k.box(-B * 0.72, top, -B * 0.72, B * 0.72, bh, B * 0.72, C.base, { flat: true, top: C.baseTop });
  k.prism(0, 0, top, bh, B, B, 4, C.base, { cap: true, top: C.baseTop });
  k.solid(-B * 0.75, -B * 0.75, B * 0.75, B * 0.75);
  // Steps up the front of the base and a lit doorway.
  k.steps(-4, 4, B * 0.72 + 5, B * 0.72, bh - top, 8, C.baseTop, top);
  k.box(-2, bh, B * 0.4, 2, bh + 3.2, B * 0.42, C.door, { glow: 'soft', faces: 's' });
  // Granite pedestal (tapering) with cornices.
  const P = 7.5 * S, py0 = bh, py1 = bh + 26 * S;
  k.frustum(-P, -P, P, P, py0, py1, 1.4 * S, C.pedestal);
  k.box(-P + 0.6, py1, -P + 0.6, P - 0.6, py1 + 1.2 * S, P - 0.6, C.pedestalTop, { flat: true });
  k.box(-P - 0.4, py0, -P - 0.4, P + 0.4, py0 + 1.4 * S, P + 0.4, C.pedestalTop, { flat: true });
  for (const y of [py0 + 9 * S, py0 + 18 * S]) k.box(-P + 0.2, y, -P + 0.2, P - 0.2, y + 0.6 * S, P - 0.2, C.pedestalTop, { flat: true });
  // Ring of lamps on the pedestal top that light the statue at night.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const x = Math.cos(a) * (P - 1.4), z = Math.sin(a) * (P - 1.4);
    k.box(x - 0.3, py1 + 1.2 * S, z - 0.3, x + 0.3, py1 + 1.8 * S, z + 0.3, C.light, { glow: true, faces: 'nsewt' });
  }
  // --- the figure (copper green) ---
  const fy = py1 + 1.2 * S;
  // Robe: a long cone with folds (two rings of slightly different shade).
  k.prism(0, 0, fy, fy + 9 * S, 4.8 * S, 4.0 * S, 14, C.copperDark);
  k.prism(0, 0, fy + 9 * S, fy + 22 * S, 4.0 * S, 2.6 * S, 14, C.copper);
  // Chest and shoulders.
  const sy = fy + 26 * S;
  k.prism(0, 0, fy + 22 * S, sy, 2.6 * S, 2.9 * S, 12, C.copper);
  k.box(-3.4 * S, sy - 1.4 * S, -1.4 * S, 3.4 * S, sy, 1.4 * S, C.copper, { flat: true });
  // A sash across the chest.
  k.beam([-2.6 * S, sy - 0.6 * S, 1.5 * S], [2.2 * S, fy + 20 * S, 1.9 * S], 0.5 * S, C.copperDark);
  // Neck and head.
  k.prism(0, 0, sy, sy + 1.3 * S, 0.9 * S, 0.9 * S, 10, C.copper);
  const hy = sy + 1.1 * S;
  k.dome(0, 0, hy, 1.7 * S, 2.1 * S, 12, 4, C.copper);
  k.prism(0, 0, hy - 1.2 * S, hy, 1.4 * S, 1.7 * S, 12, C.copper);
  // Graduation cap: a skull cap, the flat square board and a tassel hanging at the side.
  const cy = hy + 1.7 * S;
  k.prism(0, 0, cy - 0.5 * S, cy + 0.3 * S, 1.75 * S, 1.75 * S, 12, C.copperDark);
  k.box(-2.6 * S, cy + 0.3 * S, -2.6 * S, 2.6 * S, cy + 0.65 * S, 2.6 * S, C.copperDark, { flat: true });
  k.prism(0, 0, cy + 0.65 * S, cy + 0.85 * S, 0.3 * S, 0.3 * S, 6, C.gold);
  k.beam([0, cy + 0.85 * S, 0], [2.4 * S, cy + 0.7 * S, 1.2 * S], 0.12 * S, C.gold);
  k.beam([2.4 * S, cy + 0.7 * S, 1.2 * S], [2.5 * S, cy - 1.4 * S, 1.3 * S], 0.18 * S, C.gold);
  // Right arm raised high, holding the open book above the head (the book glows at night).
  const hand = [3.6 * S, sy + 11 * S, 0.8 * S];
  k.beam([3.0 * S, sy - 0.6 * S, 0], [3.9 * S, sy + 5.5 * S, 0.4 * S], 1.15 * S, C.copper);
  k.beam([3.9 * S, sy + 5.5 * S, 0.4 * S], hand, 0.95 * S, C.copper);
  const [bx, by, bz] = hand;
  const W = 2.6 * S, Hh = 3.4 * S;
  // Two pages in a shallow V facing the front, a spine and gold covers behind them.
  k.quad([bx, by, bz], [bx - W, by + 0.6 * S, bz + 0.9 * S], [bx - W, by + Hh + 0.6 * S, bz + 0.9 * S], [bx, by + Hh, bz], C.book, { glow: true });
  k.quad([bx + W, by + 0.6 * S, bz + 0.9 * S], [bx, by, bz], [bx, by + Hh, bz], [bx + W, by + Hh + 0.6 * S, bz + 0.9 * S], C.book, { glow: true });
  k.quad([bx - W, by + 0.6 * S, bz + 0.7 * S], [bx, by, bz - 0.2 * S], [bx, by + Hh, bz - 0.2 * S], [bx - W, by + Hh + 0.6 * S, bz + 0.7 * S], C.gold);
  k.quad([bx, by, bz - 0.2 * S], [bx + W, by + 0.6 * S, bz + 0.7 * S], [bx + W, by + Hh + 0.6 * S, bz + 0.7 * S], [bx, by + Hh, bz - 0.2 * S], C.gold);
  k.prism(bx, bz, by - 0.4 * S, by + Hh + 0.2 * S, 0.22 * S, 0.22 * S, 6, C.gold);
  // Left arm bent, holding a rolled scroll against the body.
  k.beam([-3.0 * S, sy - 0.6 * S, 0], [-3.6 * S, sy - 6 * S, 1.2 * S], 1.05 * S, C.copper);
  k.beam([-3.6 * S, sy - 6 * S, 1.2 * S], [-1.6 * S, sy - 7.5 * S, 2.6 * S], 0.9 * S, C.copper);
  k.beam([-3.4 * S, sy - 7.2 * S, 2.6 * S], [0.4 * S, sy - 8.4 * S, 2.6 * S], 0.7 * S, C.scroll);
  // Flood lights on the island shining up at the statue.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    k.lamp(Math.cos(a) * 25, Math.sin(a) * 25, 3.4, C.walk, C.light);
  }
  // A small jetty at the front and the name board by the steps.
  k.box(-3, top - 0.4, R - 2, 3, top, R + 16, C.jetty, { flat: true });
  const uv = sign(site.id);
  if (uv) k.nameBoard(uv, 0, B * 0.72 + 9, 10, C.board, top + 2.2);
}
