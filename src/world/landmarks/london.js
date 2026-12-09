// Roadmap 3 C6 — White Mountain City's two riverside landmarks, both original and code-built:
//
//   clockTower  a long stone hall in a gothic "parliament" style along the river (pointed
//               windows, buttresses, pinnacles, a slate roof, a small central lantern tower)
//               with a tall clock tower at its east end: square shaft, four lit clock faces,
//               an open belfry and a gilded spire. A BACKDROP only: nothing political, no
//               flags, crests or text on it except the place name board.
//               Placed on a plaza area of two blocks (data/cities/city3/places.json:
//               "landmark": { "type": "clockTower", "area": "clocktower-gardens", "facing": "S" }).
//   observationWheel  a big observation wheel on the south bank: an A-frame of white steel legs,
//               a hub, a rim of two rings with spokes and 32 round glass pods. The rim, spokes
//               and pods are built into a SPINNER (ctx.spinner, landmarks/index.js) that turns
//               slowly (types.observationWheel.turnSeconds per turn).
//
// Local frame like every landmark: +z = the front (facing), y = up from the plot. Sizes and
// colours: data/landmarks.json → types.clockTower / types.observationWheel (shared defaults).

const TAU = Math.PI * 2;

/** An n-sided tube along z (round pods, the hub): centre (cx, cy), from z0 to z1. Capped. */
function zTube(k, cx, cy, z0, z1, r, sides, hex, o = {}) {
  const pt = (a, z) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
  const inside = [cx, cy, (z0 + z1) / 2];
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * TAU, a1 = ((i + 1) / sides) * TAU;
    k.quad(pt(a0, z0), pt(a1, z0), pt(a1, z1), pt(a0, z1), hex, { inside, glow: o.glow });
    k.tri([cx, cy, z0], pt(a1, z0), pt(a0, z0), o.cap || hex, { inside, glow: o.glow });
    k.tri([cx, cy, z1], pt(a0, z1), pt(a1, z1), o.cap || hex, { inside, glow: o.glow });
  }
}

/** A pointed pinnacle (thin four-sided spire) standing at (x, z) from y. */
function pinnacle(k, x, z, y, r, h, C) {
  k.box(x - r, y, z - r, x + r, y + h * 0.35, z + r, C.stone, { flat: true, faces: 'nsewt' });
  k.prism(x, z, y + h * 0.35, y + h, r * 1.2, 0.02, 4, C.roof, { rot: Math.PI / 4 });
}

/** One wall of the hall: two rows of pointed windows (painted on). */
function hallWall(k, ax, az, bx, bz, h, bays, C) {
  k.arcade(ax, az, bx, bz, bays, h * 0.18, h * 0.46, C.window, { pointed: true, gap: 1.1 });
  k.arcade(ax, az, bx, bz, bays, h * 0.56, h * 0.86, C.window, { pointed: true, gap: 1.1 });
}

export function clockTower(k, { C, sign, site }) {
  const H = C.hallHeight ?? 22;
  // The hall: a long block along x, set back from the front (the river side).
  const x0 = -84, x1 = 44, z0 = -16, z1 = 18;
  k.box(x0, 0, z0, x1, H, z1, C.stone, { flat: true, faces: 'nsew' });
  k.box(x0 - 1, 0, z0 - 1, x1 + 1, 2.2, z1 + 1, C.stoneDark, { flat: true }); // plinth
  hallWall(k, x0, z1, x1, z1, H, 24, C);  // front (s)
  hallWall(k, x1, z0, x0, z0, H, 24, C);  // back (n)
  hallWall(k, x1, z1, x1, z0, H, 6, C);   // east end
  hallWall(k, x0, z0, x0, z1, H, 6, C);   // west end
  // Buttresses with pinnacles along both long walls, and the parapet.
  for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / 16) {
    for (const z of [z0 - 0.9, z1 + 0.9]) {
      k.box(x - 0.7, 0, z - 0.9, x + 0.7, H + 0.8, z + 0.9, C.stoneDark, { flat: true });
      pinnacle(k, x, z, H + 0.8, 0.6, 6, C);
    }
  }
  k.box(x0, H, z0, x1, H + 1.3, z0 + 0.6, C.stone, { flat: true });
  k.box(x0, H, z1 - 0.6, x1, H + 1.3, z1, C.stone, { flat: true });
  k.gable(x0 + 0.5, z0 + 0.6, x1 - 0.5, z1 - 0.6, H, 9, C.roof, 'x', C.stone);
  // Two square end towers and a central lantern tower with a slim spire.
  for (const x of [x0 + 5, x1 - 5]) {
    k.box(x - 5, 0, z1 - 9, x + 5, H + 10, z1 + 1, C.stone, { flat: true });
    k.arcade(x - 5, z1 + 1, x + 5, z1 + 1, 2, H * 0.3, H + 6, C.window, { pointed: true });
    for (const [px, pz] of [[x - 5, z1 - 9], [x + 5, z1 - 9], [x - 5, z1 + 1], [x + 5, z1 + 1]]) pinnacle(k, px, pz, H + 10, 0.7, 7, C);
  }
  k.prism(-20, 1, H + 6, H + 22, 5, 5, 8, C.stone, { rot: Math.PI / 8 });
  k.prism(-20, 1, H + 22, H + 40, 5.4, 0.05, 8, C.roof, { rot: Math.PI / 8 });
  // Front terrace by the river: paving, low wall, lamps.
  k.ground(-88, 19, 88, 40, C.paving, 0.04);
  k.box(-88, 0, 39, 88, 1.0, 40, C.stoneDark, { flat: true });
  for (let x = -80; x <= 80; x += 20) k.lamp(x, 37, 4.2, C.lampPost, C.lamp);

  // --- the clock tower at the east end ---
  const tx = 66, tz = 4, w = (C.towerWidth ?? 13) / 2;
  const shaft = C.shaftHeight ?? 60;
  k.box(tx - w - 1, 0, tz - w - 1, tx + w + 1, 3, tz + w + 1, C.stoneDark, { flat: true });
  k.box(tx - w, 0, tz - w, tx + w, shaft, tz + w, C.stone, { flat: true, faces: 'nsew' });
  // Corner shafts and slit windows up the tower.
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    k.box(tx + cx * w - 0.8, 0, tz + cz * w - 0.8, tx + cx * w + 0.8, shaft + 2, tz + cz * w + 0.8, C.stoneDark, { flat: true });
  }
  const faces = [[tx - w, tz + w, tx + w, tz + w], [tx + w, tz - w, tx - w, tz - w], [tx + w, tz + w, tx + w, tz - w], [tx - w, tz - w, tx - w, tz + w]];
  for (const [ax, az, bx, bz] of faces) k.arcade(ax, az, bx, bz, 3, 8, shaft - 16, C.window, { pointed: true, gap: 1.4 });
  // Clock stage: a wider band with a lit face on each side (hands at ten past ten).
  const cy = shaft - 6, cr = w * 0.78;
  k.box(tx - w - 0.6, shaft - 13, tz - w - 0.6, tx + w + 0.6, shaft + 1, tz + w + 0.6, C.stone, { flat: true });
  for (const [ax, az, bx, bz] of faces) {
    const len = Math.hypot(bx - ax, bz - az), ex = (bx - ax) / len, ez = (bz - az) / len;
    const nx = -ez * 0.62, nz = ex * 0.62; // just outside the wider band
    const A = [ax + nx, az + nz], B = [bx + nx, bz + nz];
    k.disc(A[0], A[1], B[0], B[1], len / 2, cy, cr + 0.6, C.gold, { segments: 20, depth: 0.02 });
    k.disc(A[0], A[1], B[0], B[1], len / 2, cy, cr, C.face, { segments: 20, depth: 0.06, glow: 'soft' });
    const c = [A[0] + ex * len / 2 + nx * 0.2, cy, A[1] + ez * len / 2 + nz * 0.2];
    const hand = (ang, l, t) => k.beam(c, [c[0] + ex * Math.cos(ang) * l, cy + Math.sin(ang) * l, c[2] + ez * Math.cos(ang) * l], t, C.hands);
    hand(Math.PI / 2 - 0.35, cr * 0.85, 0.35); // minute hand
    hand(Math.PI * 0.83, cr * 0.55, 0.5);      // hour hand
  }
  // Open belfry with arches, then the gilded spire.
  const by0 = shaft + 1, by1 = shaft + 11;
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    k.box(tx + cx * (w - 1) - 1.2, by0, tz + cz * (w - 1) - 1.2, tx + cx * (w - 1) + 1.2, by1, tz + cz * (w - 1) + 1.2, C.stone, { flat: true });
  }
  k.box(tx - w + 2, by0, tz - w + 2, tx + w - 2, by1, tz + w - 2, C.belfry, { flat: true, faces: 'nsew' });
  k.box(tx - w - 0.4, by1, tz - w - 0.4, tx + w + 0.4, by1 + 1.4, tz + w + 0.4, C.stone, { flat: true });
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pinnacle(k, tx + cx * w, tz + cz * w, by1 + 1.4, 0.8, 9, C);
  const sy = by1 + 1.4, spire = C.spireHeight ?? 26;
  k.prism(tx, tz, sy, sy + spire * 0.55, w * 0.95 * Math.SQRT2, w * 0.35, 4, C.roof, { rot: Math.PI / 4 });
  k.prism(tx, tz, sy + spire * 0.55, sy + spire, w * 0.35, 0.05, 4, C.gold, { rot: Math.PI / 4 });
  k.prism(tx, tz, sy + spire, sy + spire + 4, 0.25, 0.05, 4, C.gold);
  // Flood lights at the foot of the tower (night) and the name board on the terrace.
  for (const [lx, lz] of [[tx - w - 4, tz + w + 6], [tx + w + 4, tz + w + 6]]) k.lamp(lx, lz, 1.2, C.lampPost, C.lamp);
  k.solid(x0 - 2, z0 - 2, x1 + 2, z1 + 2);
  k.solid(tx - w - 1, tz - w - 1, tx + w + 1, tz + w + 1);
  k.solid(-88, 39, 88, 40, false);
  const uv = sign(site.id);
  if (uv) k.nameBoard(uv, 20, 30, 12, C.board);
}

export function observationWheel(k, { C, sign, site, spinner }) {
  const R = C.radius ?? 34, hubY = C.hubHeight ?? 41, zw = C.wheelZ ?? 14;
  const pods = C.pods ?? 32;
  // Boarding deck under the wheel (walkable platform) and the paved square.
  k.ground(-38, -36, 38, 36, C.paving, 0.04);
  k.box(-24, 0, zw - 9, 24, 1.4, zw + 9, C.deck, { flat: true, top: C.deckTop });
  k.platform(-24, zw - 9, 24, zw + 9, 1.4, 2);
  // A-frame legs from the hub down to two feet behind the wheel, and a tie between them.
  for (const s of [-1, 1]) {
    const foot = [s * 26, 0, zw - 20];
    k.beam([0, hubY, zw - 3], foot, 1.6, C.steel);
    k.beam([0, hubY, zw - 3], [s * 18, 0, zw - 26], 1.1, C.steel);
    k.box(foot[0] - 2, 0, foot[2] - 2, foot[0] + 2, 1.4, foot[2] + 2, C.deck, { flat: true });
    k.solid(foot[0] - 2, foot[2] - 2, foot[0] + 2, foot[2] + 2);
    // Night lights along the leg.
    for (let i = 1; i < 6; i++) {
      const t = i / 6, x = s * 26 * t, y = hubY * (1 - t), z = zw - 3 - 17 * t;
      k.box(x - 0.25, y - 0.25, z - 0.25, x + 0.25, y + 0.25, z + 0.25, C.light, { glow: true, faces: 'nsewtb' });
    }
  }
  k.beam([-26, 6, zw - 20], [26, 6, zw - 20], 0.7, C.steel);
  const uv = sign(site.id);
  if (uv) k.nameBoard(uv, 0, 32, 12, C.board);

  // --- the turning part (its own mesh, centred on the hub; local x-y = the wheel's plane) ---
  if (!spinner) return;
  const w = spinner([0, hubY, zw], C.turnSeconds ?? 240);
  zTube(w, 0, 0, -3.2, 3.2, 3.2, 12, C.hub);
  const seg = 48;
  for (const z of [-1.6, 1.6]) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
      w.beam([Math.cos(a0) * R, Math.sin(a0) * R, z], [Math.cos(a1) * R, Math.sin(a1) * R, z], 0.7, C.steel);
      if (i % 2 === 0) {
        const lx = Math.cos(a0) * (R + 0.45), ly = Math.sin(a0) * (R + 0.45);
        w.box(lx - 0.18, ly - 0.18, z - 0.18, lx + 0.18, ly + 0.18, z + 0.18, C.light, { glow: true, faces: 'nsewtb' });
      }
    }
  }
  for (let i = 0; i < pods; i++) {
    const a = (i / pods) * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    // Spokes (thin cables from both hub ends) and a cross brace between the rings.
    w.beam([c * 3, s * 3, -2.8], [c * R, s * R, -1.6], 0.18, C.cable);
    w.beam([c * 3, s * 3, 2.8], [c * R, s * R, 1.6], 0.18, C.cable);
    w.beam([c * R, s * R, -1.6], [c * R, s * R, 1.6], 0.5, C.steel);
    // A round glass pod on the outside of the rim (round along z, so it looks right at any angle).
    const pr = R + 2.4;
    zTube(w, c * pr, s * pr, -3.4, 3.4, 1.7, 8, C.pod, { cap: C.podEnd });
    w.box(c * pr - 0.2, s * pr - 0.2, -3.6, c * pr + 0.2, s * pr + 0.2, -3.4, C.light, { glow: true, faces: 'nsewtb' });
  }
}

/**
 * Market street (type 'marketStalls'): two rows of stalls with striped canopies down a plaza
 * area, strings of lights between them and goods on the counters. Local x runs along the
 * street (C.halfLength metres each way), z across it (rows at ±C.rowOffset).
 */
export function marketStalls(k, { C, sign, rng }) {
  const L = C.halfLength ?? 120, off = C.rowOffset ?? 12, step = C.spacing ?? 9;
  const cols = C.canopies || ['#c8102e', '#1f4a7a', '#2f6b3a', '#d98a1a'];
  const goods = C.goods || ['#e8473a', '#f2b632', '#3bb36b', '#8a5a3a', '#f4efe2'];
  let i = 0;
  for (const side of [-1, 1]) {
    for (let x = -L; x <= L - step + 0.1; x += step, i++) {
      const x0 = x + 0.6, x1 = x + step - 0.6;
      const zb = side * (off + 3.2), zf = side * off; // back and front (the front faces the walkway)
      const z0 = Math.min(zb, zf), z1 = Math.max(zb, zf);
      // Posts, counter, back board.
      for (const px of [x0, x1]) for (const pz of [z0, z1]) k.box(px - 0.06, 0, pz - 0.06, px + 0.06, 2.5, pz + 0.06, C.post, { flat: true });
      k.box(x0, 0, zf - side * 0.9, x1, 0.95, zf, C.counter, { flat: true, top: C.counterTop });
      k.box(x0, 0, zb - side * 0.05, x1, 2.0, zb, C.board, { flat: true });
      // Goods: a few coloured crates / heaps on the counter.
      for (let g = 0; g < 4; g++) {
        const gx = x0 + 0.4 + g * ((x1 - x0 - 0.8) / 4);
        k.box(gx, 0.95, Math.min(zf, zf - side * 0.8), gx + 0.75, 0.95 + rng.range(0.15, 0.4), Math.max(zf, zf - side * 0.8), goods[(i + g) % goods.length], { flat: true });
      }
      // Striped canopy: three strips sloping down to the front.
      const c = cols[i % cols.length];
      for (let s = 0; s < 3; s++) {
        const a = x0 - 0.2 + ((x1 - x0 + 0.4) * s) / 3, b = x0 - 0.2 + ((x1 - x0 + 0.4) * (s + 1)) / 3;
        const hex = s % 2 ? C.canopyStripe : c;
        k.quad([a, 2.9, zb], [b, 2.9, zb], [b, 2.45, zf + side * 0.6], [a, 2.45, zf + side * 0.6], hex, { inside: [(a + b) / 2, 0, (zb + zf) / 2] });
        k.quad([b, 2.9, zb], [a, 2.9, zb], [a, 2.45, zf + side * 0.6], [b, 2.45, zf + side * 0.6], hex, { inside: [(a + b) / 2, 5, (zb + zf) / 2] });
      }
      k.solid(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1);
    }
  }
  // Strings of warm lights zig-zagging over the walkway.
  for (let x = -L; x < L; x += step * 2) {
    for (let j = 1; j < 8; j++) {
      const t = j / 8, z = -off + 2 * off * t, y = 4.4 - 1.0 * 4 * t * (1 - t);
      const lx = x + step * t;
      k.box(lx - 0.1, y, z - 0.1, lx + 0.1, y + 0.2, z + 0.1, C.light, { glow: true, faces: 'nsewtb' });
    }
  }
  for (const side of [-1, 1]) for (let x = -L; x <= L; x += step * 2) k.box(x - 0.08, 0, side * off - 0.08, x + 0.08, 4.6, side * off + 0.08, C.post, { flat: true });
  const uv = sign('lantern-market');
  if (uv) k.nameBoard(uv, -L + 6, 0, 10, C.post);
}
