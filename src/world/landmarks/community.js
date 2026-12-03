// Roadmap 3 C4: landmarks of the grown city's new districts.
//   mosque        a Dhaka neighbourhood mosque — SCENERY ONLY (ROADMAP-3 rule): white prayer hall
//                 with pointed arches, a green central dome, small corner domes, two minarets, a
//                 walled courtyard with a pool. No inside, no text or symbols on it, no sounds, no
//                 game actions aimed at it. Solid like any building; explosions never damage
//                 landmarks.
//   hangoutPlaza  a Gen-Z hangout: colourful paving, a neon gateway with the name, a small stage
//                 with speakers and a light truss, a graffiti wall, food stalls (no brand names),
//                 benches, string lights. The middle is left free for the dancers of
//                 data/hotspots.json (the hotspots feature puts them there).
// Local space like every landmark: +z = the front (facing), the plot is about −38…38.
// Colours: data/landmarks.json → types.mosque / types.hangoutPlaza. Called from ./index.js (BUILDERS).

const TAU = Math.PI * 2;

/** A minaret: tapered shaft with two balconies and a small dome on top. */
function minaret(k, x, z, h, C) {
  k.prism(x, z, 0, 1.2, 2.0, 2.0, 8, C.trim, { cap: true });
  k.prism(x, z, 1.2, h, 1.45, 1.1, 8, C.minaret);
  for (const y of [h * 0.55, h * 0.85]) {
    k.prism(x, z, y, y + 0.5, 1.9, 1.9, 8, C.trim, { cap: true });
    k.prism(x, z, y - 0.6, y, 1.2, 1.9, 8, C.trim);
  }
  k.prism(x, z, h, h + 1.6, 1.0, 1.0, 8, C.minaret);
  k.dome(x, z, h + 1.6, 1.15, 1.8, 8, 3, C.dome);
  k.prism(x, z, h + 3.4, h + 4.6, 0.12, 0.02, 4, C.trim);
  k.solid(x - 2, z - 2, x + 2, z + 2);
}

/** Mosque (scenery only). */
export function mosque(k, { C, sign, site }) {
  // Courtyard paving, a path from the gate to the hall.
  k.ground(-36, -36, 36, 36, C.courtyard, 0.04);
  k.ground(-3, -2, 3, 36, C.trim, 0.05);
  // Boundary wall with a gate in the middle of the front.
  const fence = (x0, z0, x1, z1) => { k.box(x0, 0, z0, x1, 1.3, z1, C.fence, { flat: true, top: C.trim }); k.solid(x0, z0, x1, z1); };
  fence(-37, 35, -5, 35.6); fence(5, 35, 37, 35.6);
  fence(-37.6, -37.6, -37, 35.6); fence(37, -37.6, 37.6, 35.6); fence(-37.6, -37.6, 37.6, -37);
  for (const s of [-1, 1]) {
    k.box(s * 5 - 0.9, 0, 34.4, s * 5 + 0.9, 4.2, 36.2, C.gate, { flat: true });
    k.dome(s * 5, 35.3, 4.2, 1.0, 1.3, 8, 3, C.domeSmall);
    k.solid(s * 5 - 0.9, 34.4, s * 5 + 0.9, 36.2);
  }
  k.box(-5, 4.2, 34.9, 5, 4.9, 35.7, C.gate, { flat: true });
  // Prayer hall: white block with a band, parapet and pointed arches on the front and sides.
  const x0 = -20, x1 = 20, z0 = -31, z1 = -6, H = 9;
  k.box(x0, 0, z0, x1, H, z1, C.wall, { flat: true, top: C.trim });
  k.box(x0 - 0.1, H - 1.4, z0 - 0.1, x1 + 0.1, H - 0.9, z1 + 0.1, C.band, { flat: true, faces: 'nsew' });
  for (let x = x0; x < x1 - 0.1; x += 2) k.box(x + 0.3, H, z1 - 0.4, x + 1.3, H + 0.8, z1, C.wall, { flat: true });
  k.arcade(x0, z1, x1, z1, 7, 0.4, 6.6, C.arch, { pointed: true });
  k.arcade(x1, z1, x1, z0, 4, 1.2, 6.2, C.arch, { pointed: true });
  k.arcade(x0, z0, x0, z1, 4, 1.2, 6.2, C.arch, { pointed: true });
  k.steps(-12, 12, z1 + 2, z1, 0.4, 2, C.trim);
  // Central dome on a drum, smaller domes on the corners.
  k.prism(0, -18.5, H, H + 3.2, 8.2, 8.2, 16, C.wall);
  k.prism(0, -18.5, H + 2.8, H + 3.2, 8.5, 8.5, 16, C.trim);
  k.dome(0, -18.5, H + 3.2, 8, 9, 16, 5, C.dome);
  k.prism(0, -18.5, H + 12.2, H + 15, 0.25, 0.05, 6, C.trim);
  for (const [x, z] of [[x0 + 2, z0 + 2], [x1 - 2, z0 + 2], [x0 + 2, z1 - 2], [x1 - 2, z1 - 2]]) {
    k.prism(x, z, H, H + 1.6, 1.7, 1.7, 8, C.wall);
    k.dome(x, z, H + 1.6, 1.7, 2.0, 8, 3, C.domeSmall);
  }
  k.solid(x0, z0, x1, z1);
  // Two minarets at the front corners of the hall.
  minaret(k, -27, -4, 26, C);
  minaret(k, 27, -4, 26, C);
  // A pool in the courtyard with a stone rim.
  k.box(-9, 0, 8, 9, 0.45, 18, C.trim, { flat: true, faces: 'nsewt' });
  k.ground(-8.4, 8.6, 8.4, 17.4, C.pool, 0.47);
  k.solid(-9, 8, 9, 18, false);
  // Trees in round planters, lamps along the path.
  for (const [x, z] of [[-28, 12], [28, 12], [-28, 26], [28, 26], [-16, 28], [16, 28]]) {
    k.prism(x, z, 0, 0.6, 1.3, 1.2, 8, C.trim, { cap: true, top: C.plant });
    k.prism(x, z, 0.6, 2.4, 0.15, 0.12, 5, '#5a4030');
    k.dome(x, z, 2.2, 2.0, 2.6, 7, 2, C.plant);
    k.solid(x - 1.3, z - 1.3, x + 1.3, z + 1.3, false);
  }
  for (const z of [4, 16, 28]) for (const s of [-1, 1]) k.lamp(s * 5, z, 3.6, C.trim, C.lamp);
  // The place name on a small board by the gate (the name only, nothing else).
  const uv = sign(site.id);
  if (uv) k.nameBoard(uv, 16, 33, 7, C.signBack);
}

/** Hangout plaza (the dancers come from data/hotspots.json). */
export function hangoutPlaza(k, { C, sign, site, rng }) {
  // Paving with big colourful tiles; the middle is a plain dancing area.
  k.ground(-37, -37, 37, 37, C.paving, 0.04);
  const tiles = C.tiles;
  for (let x = -36, i = 0; x < 36; x += 6, i++) {
    for (let z = -24, j = 0; z < 36; z += 6, j++) {
      if (Math.abs(x + 3) < 15 && z > -22 && z < 22) continue; // the free middle
      if ((i + j) % 3) continue;
      k.ground(x + 0.3, z + 0.3, x + 5.7, z + 5.7, tiles[(i * 3 + j) % tiles.length], 0.05);
    }
  }
  // A glowing dotted ring round the dance area.
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU, x = Math.cos(a) * 12, z = Math.sin(a) * 12;
    k.ground(x - 0.4, z - 0.4, x + 0.4, z + 0.4, i % 2 ? C.neonA : C.neonB, 0.06, { glow: true });
  }
  // Neon gateway at the front with the name on it.
  for (const s of [-1, 1]) {
    k.box(s * 8 - 0.5, 0, 33.5, s * 8 + 0.5, 5.6, 34.5, C.pole, { flat: true });
    k.box(s * 8 - 0.55, 0.4, 34.5, s * 8 + 0.55, 5.4, 34.56, s < 0 ? C.neonA : C.neonB, { glow: true, faces: 's' });
    k.solid(s * 8 - 0.5, 33.5, s * 8 + 0.5, 34.5);
  }
  k.box(-8.5, 5.6, 33.4, 8.5, 6.4, 34.6, C.signBack, { flat: true });
  k.box(-8.55, 6.4, 33.35, 8.55, 6.55, 34.65, C.neonA, { glow: true, faces: 'nsewt' });
  const uv = sign(site.id);
  if (uv) {
    const w = 14, h = Math.min(2.6, w * uv.aspect);
    k.box(-w / 2 - 0.3, 6.55, 33.7, w / 2 + 0.3, 6.85 + h, 34.3, C.signBack, { flat: true });
    k.sign(uv, -w / 2, 34.3, w / 2, 34.3, 6.7, 6.7 + h);
    k.sign(uv, w / 2, 33.7, -w / 2, 33.7, 6.7, 6.7 + h);
  }
  // Stage at the back: low platform, glowing edge, speaker stacks, a light truss.
  k.box(-12, 0, -34, 12, 0.8, -26, C.stage, { flat: true });
  k.box(-12.05, 0.55, -26, 12.05, 0.75, -25.95, C.stageEdge, { glow: true, faces: 's' });
  k.solid(-12, -34, 12, -26);
  for (const s of [-1, 1]) {
    k.box(s * 14 - 1, 0, -32, s * 14 + 1, 3.2, -29.6, C.speaker, { flat: true });
    k.box(s * 14 - 0.7, 0.6, -29.6, s * 14 + 0.7, 2.6, -29.55, '#3a3a44', { flat: true, faces: 's' });
    k.solid(s * 14 - 1, -32, s * 14 + 1, -29.6);
    k.prism(s * 12.5, -30, 0.8, 7.5, 0.18, 0.18, 4, C.pole);
  }
  k.box(-12.7, 7.3, -30.3, 12.7, 7.7, -29.7, C.pole, { flat: true });
  for (let i = 0; i < 9; i++) {
    const x = -11 + i * 2.75;
    k.box(x - 0.3, 6.7, -30.25, x + 0.3, 7.3, -29.75, [C.neonA, C.neonB, C.bulb][i % 3], { glow: true, faces: 'nsewb' });
  }
  // Graffiti wall behind the stage (colourful shapes, no words).
  k.box(-30, 0, -37, 30, 4.4, -36.2, C.wall, { flat: true });
  for (let i = 0; i < 14; i++) {
    const t = 2 + i * 4.1 + rng.range(-0.8, 0.8), y = rng.range(1.4, 3.0), r = rng.range(0.6, 1.3);
    k.disc(-30, -36.2, 30, -36.2, t, y, r, C.graffiti[i % C.graffiti.length], { segments: 8 });
  }
  k.solid(-30, -37, 30, -36.2);
  // Food stalls along both sides (counters with awnings and a neon rim).
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = -14 + i * 12, x0 = s < 0 ? -35 : 31, x1 = x0 + 4;
      const col = C.stall[(i + (s > 0 ? 1 : 0)) % C.stall.length];
      k.box(x0, 0, z - 2.5, x1, 1.1, z + 2.5, col, { flat: true, top: '#e8e0d0' });
      for (const zz of [z - 2.4, z + 2.4]) k.prism(s < 0 ? x1 - 0.2 : x0 + 0.2, zz, 1.1, 2.9, 0.07, 0.07, 4, C.pole);
      k.box(x0 - 0.3, 2.9, z - 2.8, x1 + 0.3, 3.1, z + 2.8, C.awning[i % C.awning.length], { flat: true, faces: 'nsewtb' });
      k.box(x0 - 0.31, 2.7, z - 2.81, x1 + 0.31, 2.9, z + 2.81, C.neonB, { glow: true, faces: 'nsew' });
      k.solid(x0, z - 2.5, x1, z + 2.5);
    }
  }
  // Benches round the dance area (not in front of the stage).
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16, r = 19;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z < -12) continue;
    const alongX = Math.abs(Math.sin(a)) > 0.7;
    const hx = alongX ? 1.6 : 0.35, hz = alongX ? 0.35 : 1.6;
    k.box(x - hx, 0.42, z - hz, x + hx, 0.55, z + hz, C.bench, { flat: true });
    k.box(x - hx + 0.1, 0, z - hz + 0.1, x + hx - 0.1, 0.42, z + hz - 0.1, C.benchLeg, { flat: true, faces: 'nsew' });
    k.solid(x - hx, z - hz, x + hx, z + hz, false);
  }
  // String lights between four corner poles.
  const poles = [[-24, -22], [24, -22], [24, 30], [-24, 30]];
  for (const [x, z] of poles) { k.prism(x, z, 0, 6, 0.12, 0.1, 5, C.pole); k.solid(x - 0.2, z - 0.2, x + 0.2, z + 0.2, false); }
  for (let p = 0; p < 4; p++) {
    const [ax, az] = poles[p], [bx, bz] = poles[(p + 1) % 4];
    for (let t = 0.04; t < 1; t += 0.08) {
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = 5.8 - Math.sin(t * Math.PI) * 1.2;
      k.box(x - 0.12, y - 0.12, z - 0.12, x + 0.12, y + 0.12, z + 0.12, C.bulb, { glow: true, faces: 'nsewtb' });
    }
  }
  // Trees in pots in the front corners, lamps at the edge.
  for (const [x, z] of [[-30, 28], [30, 28], [-30, 20], [30, 20]]) {
    k.prism(x, z, 0, 0.9, 1.1, 0.9, 8, C.pot, { cap: true, top: C.plant });
    k.prism(x, z, 0.9, 1.8, 0.12, 0.1, 5, '#5a4030');
    k.dome(x, z, 1.6, 1.8, 2.4, 7, 2, C.plant);
    k.solid(x - 1.1, z - 1.1, x + 1.1, z + 1.1, false);
  }
  for (const x of [-20, 20]) k.lamp(x, 35, 4.5, C.pole, C.lamp);
}
