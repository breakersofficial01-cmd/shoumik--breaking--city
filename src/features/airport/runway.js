// Runway, windsock and lamp helpers for the airport and Sonali Town (Roadmap 2 S10). Used only by
// the airport feature. Everything is drawn with the landmark Kit in the field's local metres
// (x east, z south); runways run east–west along z = R.z from R.x0 to R.x1.
//
//   runway(k, R)            surface + shoulders, edge lines, dashed centreline, threshold "piano
//                           keys", the runway numbers (09 at the west end, 27 at the east end),
//                           touchdown bars, edge lights every R.lightEvery m (glow: brighter at
//                           night), green threshold / red end lights and approach light bars
//   digits(k, text, x, z, size, up, hex)   seven-segment numbers painted on the ground
//   windsock(site, W)       pole + striped sock (a sky box so aircraft hit it)
//   lampRow(site, pts, L)   street lamps with glowing heads (solid for walkers)

const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };

/** Seven-segment text on the ground. up = [ux, uz] = the direction the tops of the digits point. */
export function digits(k, text, x, z, size, up, hex, y = 0.13) {
  const [ux, uz] = up, rx = -uz, rz = ux; // right of a reader looking along `up`
  const w = size * 0.55, t = size * 0.13, gap = size * 0.25;
  const total = text.length * w + (text.length - 1) * gap;
  const P = (r, u) => [x + rx * r + ux * u, y, z + rz * r + uz * u];
  const rect = (r0, u0, r1, u1) => k.quad(P(r0, u0), P(r1, u0), P(r1, u1), P(r0, u1), hex, { inside: [x, y - 1, z] });
  [...text].forEach((ch, i) => {
    const r0 = -total / 2 + i * (w + gap), r1 = r0 + w, h = size / 2;
    const segs = SEG[ch] || '';
    if (segs.includes('a')) rect(r0, h - t, r1, h);
    if (segs.includes('g')) rect(r0, -t / 2, r1, t / 2);
    if (segs.includes('d')) rect(r0, -h, r1, -h + t);
    if (segs.includes('f')) rect(r0, 0, r0 + t, h);
    if (segs.includes('b')) rect(r1 - t, 0, r1, h);
    if (segs.includes('e')) rect(r0, -h, r0 + t, 0);
    if (segs.includes('c')) rect(r1 - t, -h, r1, 0);
  });
}

/** A small glowing light box standing on the ground. */
function light(k, x, z, hex, s = 0.22, h = 0.45) {
  k.box(x - s, 0.05, z - s, x + s, h, z + s, hex, { glow: true, faces: 'nsewt' });
}

export function runway(k, R) {
  const hw = R.width / 2, z = R.z, x0 = R.x0, x1 = R.x1;
  k.ground(x0 - 12, z - hw - R.shoulder, x1 + 12, z + hw + R.shoulder, R.shoulderColor, 0.06);
  k.ground(x0, z - hw, x1, z + hw, R.color, 0.09);
  // Edge lines + dashed centreline.
  for (const s of [-1, 1]) k.ground(x0, z + s * (hw - 0.6) - 0.35, x1, z + s * (hw - 0.6) + 0.35, R.line, 0.12);
  for (let x = x0 + 80; x < x1 - 80; x += 50) k.ground(x, z - 0.45, x + 30, z + 0.45, R.line, 0.12);
  // Both ends: piano keys, the number, touchdown bars, lights.
  for (const [end, dir, num] of [[x0, 1, R.numbers.west], [x1, -1, R.numbers.east]]) {
    const keys = Math.max(4, Math.floor(hw / 2.2));
    for (let i = 0; i < keys; i++) {
      const off = 2 + i * ((hw - 3) / keys);
      for (const s of [-1, 1]) {
        const za = z + s * off, zb = z + s * (off + (hw - 3) / keys * 0.55);
        const xa = end + dir * 6, xb = end + dir * 36;
        k.ground(Math.min(xa, xb), Math.min(za, zb), Math.max(xa, xb), Math.max(za, zb), R.line, 0.12);
      }
    }
    digits(k, num, end + dir * 56, z, Math.min(18, R.width * 0.6), [dir, 0], R.line);
    for (const d of [110, 160]) {
      for (const s of [-1, 1]) {
        const xa = end + dir * d, xb = end + dir * (d + 22);
        k.ground(Math.min(xa, xb), z + s * hw * 0.35 - 1, Math.max(xa, xb), z + s * hw * 0.35 + 1, R.line, 0.12);
      }
    }
    // Threshold (green, facing the landing plane) and end (red) light rows across the runway.
    for (let zz = z - hw; zz <= z + hw + 0.1; zz += 3) {
      light(k, end - dir * 1.5, zz, R.startLight, 0.2, 0.35);
      light(k, end - dir * 4, zz, R.endLight, 0.2, 0.35);
    }
    // Approach light bars beyond the end.
    for (let i = 1; i <= (R.approachLights || 0); i++) {
      const xx = end - dir * (8 + i * 12);
      for (let j = -2; j <= 2; j++) light(k, xx, z + j * 2.5, R.edgeLight, 0.2, 0.6);
    }
  }
  for (let x = x0; x <= x1 + 0.1; x += R.lightEvery) {
    for (const s of [-1, 1]) light(k, x, z + s * (hw + 1.2), R.edgeLight);
  }
}

/** A taxiway along x with links to the runway, yellow centre line and blue edge lights. */
export function taxiway(k, W, R) {
  const hw = W.width / 2;
  k.ground(W.x0, W.z - hw, W.x1, W.z + hw, W.color, 0.08);
  k.ground(W.x0, W.z - 0.25, W.x1, W.z + 0.25, W.line, 0.11);
  const rz = R.z + (W.z > R.z ? R.width / 2 : -R.width / 2);
  for (const x of W.links) {
    const za = Math.min(rz, W.z), zb = Math.max(rz, W.z);
    k.ground(x - hw, za, x + hw, zb, W.color, 0.075);
    k.ground(x - 0.25, za, x + 0.25, zb, W.line, 0.11);
  }
  for (let x = W.x0; x <= W.x1 + 0.1; x += W.lightEvery) {
    for (const s of [-1, 1]) {
      if (W.links.some((lx) => Math.abs(lx - x) < hw + 1) && s * (rz - W.z) > 0) continue;
      light(k, x, W.z + s * (hw + 1), W.light, 0.18, 0.35);
    }
  }
}

/** Windsock: a pole and an orange / white striped sock blowing towards +x. */
export function windsock(site, W) {
  const k = site.k, y = W.height;
  k.prism(W.x, W.z, 0, y + 0.4, 0.09, 0.07, 6, '#d9d9d6');
  k.box(W.x - 0.6, 0, W.z - 0.6, W.x + 0.6, 0.3, W.z + 0.6, '#9a9a96', { flat: true });
  const n = 8, segs = 5, len = 3.4;
  for (let i = 0; i < segs; i++) {
    const a = i / segs, b = (i + 1) / segs;
    const r0 = 0.5 - a * 0.25, r1 = 0.5 - b * 0.25;
    const x0 = W.x + 0.1 + a * len, x1 = W.x + 0.1 + b * len;
    const y0 = y - a * 0.5, y1 = y - b * 0.5;
    const hex = i % 2 ? '#f4f2ea' : '#ff6a1a';
    for (let s = 0; s < n; s++) {
      const t0 = (s / n) * Math.PI * 2, t1 = ((s + 1) / n) * Math.PI * 2;
      const p = (x, yy, r, t) => [x, yy + Math.cos(t) * r, W.z + Math.sin(t) * r];
      k.quad(p(x0, y0, r0, t0), p(x0, y0, r0, t1), p(x1, y1, r1, t1), p(x1, y1, r1, t0), hex, { inside: [(x0 + x1) / 2, (y0 + y1) / 2, W.z] });
    }
  }
  site.solid(W.x - 0.3, W.z - 0.3, W.x + 0.3, W.z + 0.3, y + 0.6, false);
}

/** Street lamps at local points [[x, z], …] (L = { height, color, glow }). */
export function lampRow(site, pts, L) {
  for (const [x, z] of pts) {
    site.k.lamp(x, z, L.height, L.color, L.glow);
    site.solid(x - 0.15, z - 0.15, x + 0.15, z + 0.15, L.height, false);
  }
}
