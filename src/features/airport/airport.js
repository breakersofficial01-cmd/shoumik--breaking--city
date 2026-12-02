// Breaking City International Airport (Roadmap 2 S10), built in code with the landmark Kit when
// Shoumik first comes near (data/streaming.json → areas 'airport'). Used only by the airport
// feature. Numbers: data/airport.json → airport (local metres from the pad centre, x east, z south).
//
//   airside   runway 09/27 with markings and lights, a taxiway with three links, the apron with
//             stand lines and a helipad, three hangars (vaulted roofs, open doors), a windsock,
//             tall floodlight masts
//   landside  the terminal (glass fronts, a canopy, neon roof line, the name board on both
//             sides), the control tower, a forecourt, the car park, the access road from the gate
//   fence     round the whole pad with the gate (pillars + name board) on the west side, where
//             Airport Road comes in from the Northern Highway
// Parked aircraft are not part of this mesh (the airport + planes features place them).

import { FACADE } from '../../assets/proceduralTextures.js';
import { runway, taxiway, windsock, lampRow } from './runway.js';
import { nameBoard } from './boards.js';

export async function buildAirport(site, A, name) {
  const k = site.k;
  const pad = site.frame.pad;
  const hx = (pad.x1 - pad.x0) / 2, hz = (pad.z1 - pad.z0) / 2;

  // ---------------------------------------------------------------- airside ground
  const Ap = A.apron;
  k.ground(Ap.x0, Ap.z0, Ap.x1, Ap.z1, Ap.color, 0.05);
  runway(k, A.runway);
  taxiway(k, A.taxiway, A.runway);
  for (const s of A.stands) {
    // Lead-in line + stop bar (stands face east: the nose points +x).
    k.ground(s.x - 30, s.z - 0.2, s.x + 22, s.z + 0.2, Ap.line, 0.09);
    k.ground(s.x + 19, s.z - 4, s.x + 19.5, s.z + 4, Ap.line, 0.09);
  }
  for (const p of A.parking) k.ground(p.x - 6, p.z - 6, p.x + 6, p.z + 6, '#7c7c76', 0.07);
  helipad(k, A.helipad);

  // ---------------------------------------------------------------- hangars
  const Hg = A.hangar;
  for (const h of A.hangars) {
    const z0 = Hg.z0, z1 = Hg.z1, x0 = h.x0, x1 = h.x1, H = Hg.height;
    k.box(x0, 0, z0, x1, H, z1, Hg.color, { faces: 'sew', tile: FACADE.PLAIN });
    // Front (north): jambs + a band above the open door; dark inside.
    k.box(x0, 0, z0, x0 + 2, H, z0 + 0.4, Hg.color, { faces: 'nwe', flat: true });
    k.box(x1 - 2, 0, z0, x1, H, z0 + 0.4, Hg.color, { faces: 'nwe', flat: true });
    k.box(x0 + 2, H - 2.2, z0, x1 - 2, H, z0 + 0.4, Hg.color, { faces: 'nb', flat: true });
    k.box(x0 + 2, H - 2.6, z0 - 0.05, x1 - 2, H - 2.2, z0 + 0.4, Hg.stripe, { faces: 'nb', flat: true });
    k.wall(x1 - 2, z0 + 6, x0 + 2, z0 + 6, 0, H - 2.2, Hg.door, { flat: true });
    k.ground(x0 + 2, z0 + 0.4, x1 - 2, z0 + 6, '#3b3e42', 0.08);
    k.vault(x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3, H, Hg.vault, Hg.roof, 'z', 8, Hg.color);
    site.solid(x0, z0 + 0.4, x1, z1, H + Hg.vault);
  }

  // ---------------------------------------------------------------- terminal
  const T = A.terminal;
  const mid = (T.x0 + T.x1) / 2;
  k.box(T.x0, 0, T.z0, T.x1, T.height, T.z1, T.color, { faces: 'ewt', top: T.roof, tile: FACADE.PLAIN });
  k.facade(T.x1, T.z0, T.x0, T.z0, 0, T.height - 1.2, T.glass, FACADE.GLASS, 3, 4);     // apron side (north)
  k.facade(T.x0, T.z1, T.x1, T.z1, 0, T.height - 1.2, T.glass, FACADE.GLASS, 3, 4);     // landside (south)
  for (const z of [T.z0, T.z1]) {
    const north = z === T.z0;
    k.box(T.x0, T.height - 1.2, z - 0.05, T.x1, T.height, z + 0.05, T.frame, { faces: north ? 'n' : 's', flat: true });
    k.box(T.x0 - 0.4, T.height, z - 0.4, T.x1 + 0.4, T.height + 0.35, z + 0.4, T.neon, { glow: true, faces: 'nsew' });
  }
  // Landside canopy on columns, glowing entrance doors.
  k.box(T.x0 - 4, 7.6, T.z1, T.x1 + 4, 8.2, T.z1 + 11, T.canopy, { flat: true, faces: 'nsewtb' });
  for (let x = T.x0; x <= T.x1 + 0.1; x += 14.5) {
    k.prism(x, T.z1 + 10, 0, 7.6, 0.3, 0.3, 8, T.frame);
    site.solid(x - 0.3, T.z1 + 9.7, x + 0.3, T.z1 + 10.3, 7.6, false);
  }
  for (const x of [mid - 30, mid, mid + 30]) k.box(x - 4, 0.1, T.z1, x + 4, 3.6, T.z1 + 0.08, '#9fe8ff', { glow: true, faces: 's' });
  site.solid(T.x0, T.z0, T.x1, T.z1, T.height + 0.5);
  // Name boards: big on the roof facing the apron, smaller on the canopy facing the forecourt.
  await nameBoard(site, name, { width: 56, height: 6, bg: '#10263a', ink: '#ffffff', line: T.neon, at: [mid, T.height + 3.6, T.z0 + 1], facing: 180 });
  k.box(mid - 20, T.height, T.z0 + 0.6, mid - 19.6, T.height + 3.2, T.z0 + 1.0, T.frame, { flat: true });
  k.box(mid + 19.6, T.height, T.z0 + 0.6, mid + 20, T.height + 3.2, T.z0 + 1.0, T.frame, { flat: true });
  await nameBoard(site, name, { width: 44, height: 4.6, bg: '#10263a', ink: '#ffffff', line: T.neon, at: [mid, 10.6, T.z1 + 11.2], facing: 0 });
  k.box(mid - 22, 8.2, T.z1 + 10.9, mid + 22, 8.3, T.z1 + 11.1, T.frame, { flat: true, faces: 'nsewt' });

  // ---------------------------------------------------------------- control tower
  const W = A.tower;
  k.box(W.x - W.base, 0, W.z - W.base, W.x + W.base, 6, W.z + W.base, W.color, { tile: FACADE.OFFICE, floors: 2, top: W.roof });
  k.prism(W.x, W.z, 6, W.height, W.shaft, W.shaft * 0.9, 8, W.color);
  k.prism(W.x, W.z, W.height, W.height + 0.8, W.shaft, W.cab, 8, W.color);
  k.prism(W.x, W.z, W.height + 0.8, W.height + 5, W.cab, W.cab * 1.12, 8, W.glass);
  k.prism(W.x, W.z, W.height + 5, W.height + 5.7, W.cab * 1.2, W.cab * 0.6, 8, W.roof, { cap: true });
  k.prism(W.x, W.z, W.height + 5.7, W.height + 11, 0.12, 0.08, 4, '#c9c9c9');
  k.box(W.x - 0.25, W.height + 11, W.z - 0.25, W.x + 0.25, W.height + 11.5, W.z + 0.25, W.beacon, { glow: true, faces: 'nsewt' });
  k.prism(W.x, W.z, W.height + 2.6, W.height + 2.85, W.cab * 1.07, W.cab * 1.08, 8, '#36c6ff', { glow: true });
  site.solid(W.x - W.base, W.z - W.base, W.x + W.base, W.z + W.base, W.height + 6);

  // ---------------------------------------------------------------- landside
  const L = A.landside;
  const fx0 = -hx + A.fence.inset;
  k.ground(-hx - 2, L.roadZ - L.roadWidth / 2, L.forecourt[2], L.roadZ + L.roadWidth / 2, L.road, 0.08);
  for (let x = fx0 + 4; x < L.forecourt[2] - 6; x += 12) k.ground(x, L.roadZ - 0.15, x + 6, L.roadZ + 0.15, L.line, 0.11);
  k.ground(L.forecourt[0], L.forecourt[1], L.forecourt[2], L.forecourt[3], L.forecourtColor, 0.07);
  k.ground(L.park[0], L.park[1], L.park[2], L.park[3], L.parkColor, 0.08);
  for (let x = L.park[0] + 3; x < L.park[2]; x += 3) {
    k.ground(x - 0.08, L.park[1] + 1, x + 0.08, L.park[1] + 6, L.line, 0.11);
    k.ground(x - 0.08, L.park[3] - 6, x + 0.08, L.park[3] - 1, L.line, 0.11);
  }
  const Lm = A.lamps;
  const lamps = [];
  for (let x = fx0 + 20; x < L.forecourt[2]; x += Lm.every) lamps.push([x, L.roadZ - L.roadWidth / 2 - 1.5], [x, L.roadZ + L.roadWidth / 2 + 1.5]);
  lampRow(site, lamps, Lm);
  for (const [x, z] of Lm.masts) {
    k.prism(x, z, 0, Lm.mastHeight, 0.25, 0.16, 6, Lm.color);
    k.box(x - 1.4, Lm.mastHeight, z - 0.5, x + 1.4, Lm.mastHeight + 0.6, z + 0.5, Lm.glow, { glow: true, faces: 'nsewtb' });
    site.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, Lm.mastHeight + 0.6, false);
  }
  windsock(site, A.windsock);

  // ---------------------------------------------------------------- fence + gate
  fence(site, A.fence, hx, hz);
  const G = A.fence.gate;
  await nameBoard(site, name, { width: 2 * G.half + 2, height: 2.4, bg: '#10263a', ink: '#ffffff', line: G.band, at: [fx0 - 0.5, G.height + 1.6, G.z], facing: 270 });
}

/** Helipad on the apron: dark disc, yellow ring, white H. */
function helipad(k, H) {
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const p = (a, r) => [H.x + Math.cos(a) * r, 0.1, H.z + Math.sin(a) * r];
    const below = { inside: [H.x, -1, H.z] };
    k.quad(p(a0, 0), p(a0, H.r), p(a1, H.r), p(a1, 0), '#3b3d40', below);
    k.quad(p(a0, H.r * 0.82), p(a0, H.r * 0.92), p(a1, H.r * 0.92), p(a1, H.r * 0.82), H.ring, { ...below, glow: true });
  }
  const s = H.r * 0.45, t = H.r * 0.1;
  k.ground(H.x - s, H.z - s, H.x - s + t * 1.4, H.z + s, H.mark, 0.13);
  k.ground(H.x + s - t * 1.4, H.z - s, H.x + s, H.z + s, H.mark, 0.13);
  k.ground(H.x - s, H.z - t / 2, H.x + s, H.z + t / 2, H.mark, 0.13);
}

/** Perimeter fence (posts, rails, wire strands, barbed top) with the gate on the west side. */
function fence(site, F, hx, hz) {
  const k = site.k;
  const x0 = -hx + F.inset, x1 = hx - F.inset, z0 = -hz + F.inset, z1 = hz - F.inset;
  const G = F.gate, H = F.height;
  const run = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.5) return;
    const n = Math.max(1, Math.round(len / F.postEvery));
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      k.box(x - 0.07, 0, z - 0.07, x + 0.07, H + 0.3, z + 0.07, F.post, { flat: true, faces: 'nsew' });
    }
    const along = Math.abs(bx - ax) > Math.abs(bz - az);
    for (const [y, t, hex] of [[0.25, 0.05, F.color], [H * 0.5, 0.04, F.color], [H, 0.05, F.color], [H + 0.28, 0.03, '#4a4c50']]) {
      if (along) k.box(Math.min(ax, bx), y - t, az - t, Math.max(ax, bx), y + t, az + t, hex, { flat: true, faces: 'nst' });
      else k.box(ax - t, y - t, Math.min(az, bz), ax + t, y + t, Math.max(az, bz), hex, { flat: true, faces: 'ewt' });
    }
    // Wire mesh look: thin vertical strands between the posts.
    if (along) for (let x = Math.min(ax, bx) + 1.5; x < Math.max(ax, bx); x += 1.5) k.box(x - 0.015, 0.25, az - 0.015, x + 0.015, H, az + 0.015, F.color, { flat: true, faces: 'ns' });
    else for (let z = Math.min(az, bz) + 1.5; z < Math.max(az, bz); z += 1.5) k.box(ax - 0.015, 0.25, z - 0.015, ax + 0.015, H, z + 0.015, F.color, { flat: true, faces: 'ew' });
    site.solid(Math.min(ax, bx) - 0.15, Math.min(az, bz) - 0.15, Math.max(ax, bx) + 0.15, Math.max(az, bz) + 0.15, H, false);
  };
  run(x0, z0, x1, z0);
  run(x1, z0, x1, z1);
  run(x0, z1, x1, z1);
  run(x0, z0, x0, G.z - G.half);
  run(x0, G.z + G.half, x0, z1);
  // Gate: two pillars and a beam (the name board goes on it) facing the road (west).
  for (const s of [-1, 1]) {
    const z = G.z + s * (G.half + 0.6);
    k.box(x0 - 0.7, 0, z - 0.7, x0 + 0.7, G.height, z + 0.7, G.color, { top: G.band });
    k.box(x0 - 0.75, G.height - 0.6, z - 0.75, x0 + 0.75, G.height - 0.3, z + 0.75, G.band, { flat: true, faces: 'nsew' });
    site.solid(x0 - 0.7, z - 0.7, x0 + 0.7, z + 0.7, G.height);
  }
  k.box(x0 - 0.4, G.height, G.z - G.half - 1.3, x0 + 0.4, G.height + 0.4, G.z + G.half + 1.3, G.band, { flat: true, faces: 'nsewtb' });
  // Guard booth just inside the gate.
  k.box(x0 + 3, 0, G.z + G.half + 3, x0 + 6, 2.6, G.z + G.half + 6, '#e4e1d8', { faces: 'nsew', flat: true });
  k.box(x0 + 2.7, 2.6, G.z + G.half + 2.7, x0 + 6.3, 2.85, G.z + G.half + 6.3, G.band, { flat: true, faces: 'nsewtb' });
  site.solid(x0 + 3, G.z + G.half + 3, x0 + 6, G.z + G.half + 6, 2.9);
}
