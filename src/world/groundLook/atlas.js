// Decal picture for the ground look (Roadmap 2 G3), painted in code — nothing to download.
// 4 x 2 tiles (DECAL order below). Transparent around the marks so a tile can be laid over the
// road as a quad. Registered as 'texture.groundDecals' in the asset registry, so a real CC0
// picture with the same layout can replace it from data/assets.json.

import * as THREE from 'three';
import { Rng } from '../../core/rng.js';

export const DECAL = { CRACK: 0, WEB: 1, PATCH: 2, OIL: 3, PUDDLE: 4, KERB: 5, PAVERS: 6, MANHOLE: 7 };
const COLS = 4, ROWS = 2;

/** UV rectangle [u0, v0, u1, v1] of a tile (inset half a texel against bleeding). */
export function decalUV(tile, px = 128) {
  const col = tile % COLS, row = Math.floor(tile / COLS);
  const iu = 0.5 / (px * COLS), iv = 0.5 / (px * ROWS);
  // Canvas row 0 is the TOP of the picture = v near 1 (CanvasTexture flips Y).
  return [col / COLS + iu, 1 - (row + 1) / ROWS + iv, (col + 1) / COLS - iu, 1 - row / ROWS - iv];
}

/** A jagged dark line from (x0,y0) going right, with a few side branches. k = width factor. */
function crackLine(ctx, rng, x0, y0, len, S, k = 1) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const walk = (x, y, ang, steps, width) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < steps; i++) {
      ang += rng.range(-0.55, 0.55);
      x += Math.cos(ang) * len / steps; y += Math.sin(ang) * len / steps;
      x = Math.max(4, Math.min(S - 4, x)); y = Math.max(4, Math.min(S - 4, y));
      ctx.lineTo(x, y);
      if (width > 1.4 && rng.chance(0.18)) {
        ctx.stroke();
        walk(x, y, ang + rng.pick([-1, 1]) * rng.range(0.6, 1.2), Math.max(2, steps >> 2), width * 0.6);
        ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  };
  walk(x0, y0, rng.range(-0.25, 0.25), 18, (S / 40) * k);
}

const painters = {
  [DECAL.CRACK](ctx, rng, S) {
    // A soft dark halo (sunken edge) first, then the sharp crack on top — readable from a car.
    const seed = rng.s;
    ctx.strokeStyle = 'rgba(20,20,22,0.28)';
    crackLine(ctx, rng, 6, S * 0.5, S * 0.95, S, 3.2);
    rng.s = seed;
    ctx.strokeStyle = 'rgba(10,10,12,0.95)';
    crackLine(ctx, rng, 6, S * 0.5, S * 0.95, S, 1.4);
    ctx.strokeStyle = 'rgba(14,14,16,0.75)';
    crackLine(ctx, rng, S * 0.3, S * 0.4, S * 0.5, S, 1);
  },
  [DECAL.WEB](ctx, rng, S) {
    // Alligator cracking: a web of small cells inside a soft oval.
    const c = S / 2;
    ctx.save();
    ctx.beginPath(); ctx.ellipse(c, c, S * 0.46, S * 0.36, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(30,30,32,0.22)';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(15,15,17,0.8)';
    ctx.lineWidth = S / 80;
    const cell = S / 9;
    for (let y = 0; y <= S; y += cell) {
      for (let x = 0; x <= S; x += cell) {
        const jx = x + rng.range(-cell * 0.35, cell * 0.35), jy = y + rng.range(-cell * 0.35, cell * 0.35);
        ctx.beginPath(); ctx.moveTo(jx, jy);
        ctx.lineTo(jx + cell + rng.range(-3, 3), jy + rng.range(-4, 4));
        ctx.moveTo(jx, jy); ctx.lineTo(jx + rng.range(-4, 4), jy + cell + rng.range(-3, 3));
        ctx.stroke();
      }
    }
    ctx.restore();
  },
  [DECAL.PATCH](ctx, rng, S) {
    // Repaired asphalt: a darker, smoother rectangle with a ragged edge and a black seam.
    const m = S * 0.07;
    const corners = [[m, m], [S - m, m], [S - m, S - m], [m, S - m]];
    ctx.beginPath();
    let first = true;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = corners[i], [bx, by] = corners[(i + 1) % 4];
      for (let k = 0; k < 6; k++) {
        const x = ax + (bx - ax) * k / 6 + rng.range(-3, 3), y = ay + (by - ay) * k / 6 + rng.range(-3, 3);
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
      }
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(38,38,42,0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(12,12,14,0.9)';
    ctx.lineWidth = S / 50;
    ctx.stroke();
    for (let i = 0; i < 260; i++) { // aggregate speckles
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(90,90,95,0.35)' : 'rgba(10,10,12,0.35)';
      ctx.fillRect(rng.range(m + 3, S - m - 3), rng.range(m + 3, S - m - 3), 2, 2);
    }
  },
  [DECAL.OIL](ctx, rng, S) {
    // A few overlapping dark soft blobs, darkest in the middle.
    for (let i = 0; i < 7; i++) {
      const x = S / 2 + rng.range(-S * 0.18, S * 0.18), y = S / 2 + rng.range(-S * 0.18, S * 0.18);
      const r = rng.range(S * 0.12, S * 0.3);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(8,8,10,0.5)');
      g.addColorStop(0.6, 'rgba(14,12,16,0.3)');
      g.addColorStop(1, 'rgba(14,12,16,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
    }
  },
  [DECAL.PUDDLE](ctx, rng, S) {
    // White mask (the puddle material colours it); soft, irregular edge.
    for (let i = 0; i < 9; i++) {
      const x = S / 2 + rng.range(-S * 0.17, S * 0.17), y = S / 2 + rng.range(-S * 0.12, S * 0.12);
      const r = rng.range(S * 0.16, S * 0.3);
      const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * rng.range(0.6, 1), rng.range(0, Math.PI), 0, Math.PI * 2); ctx.fill();
    }
  },
  [DECAL.KERB](ctx, rng, S) {
    // One period of black-and-yellow kerb paint: yellow left half, black right half, a bit worn.
    ctx.fillStyle = '#f0c01c'; ctx.fillRect(0, 0, S / 2, S);
    ctx.fillStyle = '#1c1c1c'; ctx.fillRect(S / 2, 0, S / 2, S);
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = rng.chance(0.6) ? 'rgba(120,110,95,0.45)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(rng.range(0, S), rng.range(0, S), rng.int(1, 3), rng.int(1, 3));
    }
  },
  [DECAL.PAVERS](ctx, rng, S) {
    // Red brick pavers: 2:1 bricks laid in alternating pairs (basket weave) with grey grout.
    ctx.fillStyle = '#6d5a4c'; ctx.fillRect(0, 0, S, S);
    const b = S / 8;
    for (let y = 0; y < S; y += b) {
      for (let x = 0; x < S; x += b) {
        const flip = (Math.round(x / b) + Math.round(y / b)) % 2 === 0;
        const tone = rng.range(0.82, 1.08);
        ctx.fillStyle = `rgb(${Math.round(146 * tone)},${Math.round(84 * tone)},${Math.round(66 * tone)})`;
        if (flip) { ctx.fillRect(x + 1, y + 1, b - 2, b / 2 - 1.5); ctx.fillRect(x + 1, y + b / 2 + 0.5, b - 2, b / 2 - 1.5); }
        else { ctx.fillRect(x + 1, y + 1, b / 2 - 1.5, b - 2); ctx.fillRect(x + b / 2 + 0.5, y + 1, b / 2 - 1.5, b - 2); }
      }
    }
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = rng.chance(0.5) ? 'rgba(0,0,0,0.12)' : 'rgba(255,230,200,0.1)';
      ctx.fillRect(rng.range(0, S), rng.range(0, S), 2, 2);
    }
  },
  [DECAL.MANHOLE](ctx, rng, S) {
    // Round cast-iron cover: dark disc, rim and a cross-hatched grip pattern.
    const c = S / 2, r = S * 0.44;
    ctx.fillStyle = 'rgba(40,40,42,1)';
    ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(95,92,88,1)'; ctx.lineWidth = S / 24;
    ctx.beginPath(); ctx.arc(c, c, r - S / 48, 0, Math.PI * 2); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, r * 0.8, 0, Math.PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(78,76,72,1)'; ctx.lineWidth = S / 64;
    for (let k = -S; k < S; k += S / 10) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + S, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(k + S, 0); ctx.lineTo(k, S); ctx.stroke();
    }
    ctx.restore();
  },
};

/** Paint the decal picture. @param {number} px  pixels per tile */
export function makeDecalAtlas(px = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = px * COLS;
  canvas.height = px * ROWS;
  const ctx = canvas.getContext('2d');
  const rng = new Rng(4471);
  for (let t = 0; t < COLS * ROWS; t++) {
    ctx.save();
    ctx.translate((t % COLS) * px, Math.floor(t / COLS) * px);
    ctx.beginPath(); ctx.rect(0, 0, px, px); ctx.clip();
    painters[t](ctx, rng, px);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}
