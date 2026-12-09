// Roadmap 3 C7: the animated postcard of a city for the "new city unlocked" moment. Drawn on a
// 2D canvas every frame (no second WebGL context: the unlock happens while a city is running on a
// phone). A slow camera drift (zoom + pan) over a sunset sky, a far and a near skyline with
// twinkling windows, the city's landmarks (data/cities.json → cities[].postcard.landmarks) and
// water with the sun's reflection. Everything comes from the data; shapes are original and simple.
//
//   const card = new Postcard(canvas, postcardCfg, { pan, seconds, seed })
//   card.fit()            // after the canvas is on screen / resized
//   card.draw(t)          // t = seconds since the moment started

/** Small seeded random (mulberry32), so a city's skyline is the same every time. */
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    let t = (s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Postcard {
  constructor(canvas, cfg, { pan = 0.12, seconds = 8, seed = 7 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cfg = cfg;
    this.pan = pan;
    this.seconds = seconds;
    const r = rng(seed);
    const S = cfg.skyline || {};
    // Buildings as fractions of the card: x, width, height; plus a window pattern seed each.
    const row = (n, minH, maxH) => {
      const list = [];
      let x = -0.05;
      for (let i = 0; i < n && x < 1.05; i++) {
        const w = 0.025 + r() * 0.045;
        list.push({ x, w, h: minH + r() * (maxH - minH), seed: (r() * 1e9) | 0, roof: r() });
        x += w * (0.75 + r() * 0.5);
      }
      return list;
    };
    this.far = row((S.count || 24) * 1.4, (S.minH || 0.15) * 0.8, (S.maxH || 0.5) * 0.75);
    this.near = row(S.count || 24, S.minH || 0.15, S.maxH || 0.5);
    // Keep the near buildings low in front of a landmark, so the landmarks always show.
    for (const L of cfg.landmarks || []) {
      const reach = L.type === 'bridge' ? 0.05 : L.type === 'wheel' ? 0.14 : 0.07;
      for (const b of [...this.near, ...this.far]) {
        if (Math.abs(b.x + b.w / 2 - L.x) < reach + b.w / 2) b.h = Math.min(b.h, L.h * (L.type === 'bridge' ? 0.9 : 0.3));
      }
    }
  }

  /** Fit the canvas to its CSS size (device pixels, capped at 2×). */
  fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const b = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(2, Math.round(b.width * dpr));
    this.canvas.height = Math.max(2, Math.round(b.height * dpr));
  }

  draw(t) {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height, P = this.cfg;
    const k = Math.min(1, t / this.seconds);
    const zoom = 1 + this.pan * (1 - k);                // slow zoom out: the "fly-over"
    const shift = this.pan * W * 0.35 * (0.5 - k);      // and a slow pan to the right
    const horizon = H * (P.water ? 0.74 : 0.9);

    c.save();
    c.clearRect(0, 0, W, H);
    c.translate(W / 2 + shift, H / 2);
    c.scale(zoom, zoom);
    c.translate(-W / 2, -H / 2);

    // Sky + sun.
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, P.sky[0]);
    sky.addColorStop(1, P.sky[1]);
    c.fillStyle = sky;
    c.fillRect(-W * 0.2, -H * 0.2, W * 1.4, horizon + H * 0.2);
    const sx = W * 0.68, sy = horizon - H * 0.2, sr = H * 0.1;
    const glow = c.createRadialGradient(sx, sy, sr * 0.3, sx, sy, sr * 3.2);
    glow.addColorStop(0, P.sun);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow;
    c.fillRect(sx - sr * 3.2, sy - sr * 3.2, sr * 6.4, sr * 6.4);
    c.fillStyle = P.sun;
    c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill();

    const S = P.skyline || {};
    // Far skyline: flat, a little see-through.
    c.globalAlpha = 0.45;
    c.fillStyle = S.color || '#222';
    for (const b of this.far) c.fillRect(b.x * W, horizon - b.h * H, b.w * W + 1, b.h * H);
    c.globalAlpha = 1;
    // Landmarks stand between the two skylines.
    for (const L of P.landmarks || []) this.landmark(L, W, H, horizon, t, S.color || '#222');
    // Near skyline with windows that light up one by one and twinkle.
    for (const b of this.near) this.building(b, W, H, horizon, t, S);

    // Water with the sun's reflection.
    if (P.water) {
      c.fillStyle = P.water;
      c.fillRect(-W * 0.2, horizon, W * 1.4, H * 0.5);
      c.fillStyle = P.sun;
      for (let i = 0; i < 9; i++) {
        const y = horizon + 6 + i * (H - horizon) / 9;
        const w = sr * (1.6 - i * 0.12) * (0.8 + 0.2 * Math.sin(t * 3 + i));
        c.globalAlpha = 0.55 - i * 0.05;
        c.fillRect(sx - w / 2 + Math.sin(t * 2 + i * 1.7) * 4, y, w, 2 + i * 0.3);
      }
      c.globalAlpha = 1;
    }
    c.restore();
  }

  building(b, W, H, horizon, t, S) {
    const c = this.ctx;
    const x = b.x * W, w = b.w * W, h = b.h * H, y = horizon - h;
    c.fillStyle = S.color || '#222';
    c.fillRect(x, y, w + 1, h);
    if (b.roof > 0.8) c.fillRect(x + w * 0.45, y - h * 0.12, Math.max(1, w * 0.06), h * 0.12); // antenna
    const r = rng(b.seed);
    const cw = Math.max(2, w / 6), ch = Math.max(2, H * 0.018);
    c.fillStyle = S.windows || '#ffd98a';
    for (let yy = y + ch; yy < horizon - ch; yy += ch * 2.2) {
      for (let xx = x + cw * 0.7; xx < x + w - cw; xx += cw * 1.8) {
        const on = r(), when = r() * 3;
        if (on < 0.45 || t < when) continue;
        c.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 0.8 + on * 20));
        c.fillRect(xx, yy, cw, ch);
      }
    }
    c.globalAlpha = 1;
  }

  /** Simple original silhouettes, one per type. x / h are fractions of the card. */
  landmark(L, W, H, horizon, t, color) {
    const c = this.ctx, cx = L.x * W, h = L.h * H, base = horizon;
    c.fillStyle = color;
    c.strokeStyle = color;
    const light = this.cfg.skyline?.windows || '#ffd98a';
    if (L.type === 'statue') {
      // Pedestal, a robed figure raising a glowing open book.
      c.fillRect(cx - h * 0.12, base - h * 0.3, h * 0.24, h * 0.3);
      c.fillRect(cx - h * 0.16, base - h * 0.08, h * 0.32, h * 0.08);
      c.beginPath();
      c.moveTo(cx - h * 0.09, base - h * 0.3); c.lineTo(cx - h * 0.05, base - h * 0.72);
      c.lineTo(cx + h * 0.05, base - h * 0.72); c.lineTo(cx + h * 0.09, base - h * 0.3); c.fill();
      c.beginPath(); c.arc(cx, base - h * 0.77, h * 0.05, 0, Math.PI * 2); c.fill();
      c.fillRect(cx + h * 0.03, base - h * 0.95, h * 0.03, h * 0.25);       // raised arm
      c.shadowColor = light; c.shadowBlur = h * 0.15;
      c.fillStyle = light;
      c.fillRect(cx - h * 0.01, base - h * 1.0, h * 0.11, h * 0.05);        // the book
      c.shadowBlur = 0;
    } else if (L.type === 'spire') {
      const w = h * 0.16;
      c.fillRect(cx - w / 2, base - h * 0.62, w, h * 0.62);
      c.fillRect(cx - w * 0.36, base - h * 0.8, w * 0.72, h * 0.2);
      c.fillRect(cx - w * 0.2, base - h * 0.9, w * 0.4, h * 0.1);
      c.fillRect(cx - 1.5, base - h, 3, h * 0.1);
      c.fillStyle = light;
      c.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 2));
      c.beginPath(); c.arc(cx, base - h, 3, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    } else if (L.type === 'clockTower') {
      const w = h * 0.14;
      c.fillRect(cx - w / 2, base - h * 0.78, w, h * 0.78);
      c.fillRect(cx - w * 0.62, base - h * 0.86, w * 1.24, h * 0.1);
      c.beginPath(); c.moveTo(cx - w * 0.5, base - h * 0.86); c.lineTo(cx, base - h); c.lineTo(cx + w * 0.5, base - h * 0.86); c.fill();
      c.fillRect(cx - h * 0.5, base - h * 0.3, h * 0.5, h * 0.3);           // the long hall beside it
      c.fillStyle = light;
      c.shadowColor = light; c.shadowBlur = h * 0.08;
      c.beginPath(); c.arc(cx, base - h * 0.68, w * 0.36, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = color; c.lineWidth = Math.max(1, w * 0.06);
      const a = t * 0.5;
      c.beginPath(); c.moveTo(cx, base - h * 0.68); c.lineTo(cx + Math.sin(a) * w * 0.28, base - h * 0.68 - Math.cos(a) * w * 0.28); c.stroke();
    } else if (L.type === 'wheel') {
      const r = h * 0.45, wy = base - h * 0.52;
      c.lineWidth = Math.max(1.5, r * 0.04);
      c.beginPath(); c.moveTo(cx - r * 0.5, base); c.lineTo(cx, wy); c.lineTo(cx + r * 0.5, base); c.stroke();
      c.beginPath(); c.arc(cx, wy, r, 0, Math.PI * 2); c.stroke();
      const turn = t * 0.25;
      c.lineWidth = Math.max(1, r * 0.015);
      for (let i = 0; i < 16; i++) {
        const a = turn + (i / 16) * Math.PI * 2;
        c.beginPath(); c.moveTo(cx, wy); c.lineTo(cx + Math.cos(a) * r, wy + Math.sin(a) * r); c.stroke();
        c.fillStyle = i % 2 ? light : color;
        c.beginPath(); c.arc(cx + Math.cos(a) * r, wy + Math.sin(a) * r, r * 0.06, 0, Math.PI * 2); c.fill();
      }
    } else if (L.type === 'bridge') {
      // Two towers and a hanging cable over a long deck.
      const span = H * 0.9, x0 = cx - span / 2, x1 = cx + span / 2, deck = base - h * 0.25;
      c.fillRect(x0 - span * 0.1, deck, span * 1.2, Math.max(2, h * 0.06));
      for (const x of [x0 + span * 0.2, x1 - span * 0.2]) c.fillRect(x - h * 0.03, base - h, h * 0.06, h);
      c.lineWidth = Math.max(1, h * 0.02);
      c.beginPath();
      c.moveTo(x0 - span * 0.1, deck);
      c.quadraticCurveTo(x0 + span * 0.2, base - h, x0 + span * 0.2, base - h);
      c.quadraticCurveTo(cx, deck - h * 0.1, x1 - span * 0.2, base - h);
      c.quadraticCurveTo(x1 - span * 0.2, base - h, x1 + span * 0.1, deck);
      c.stroke();
    }
  }
}
