// Feature: cityUnlock (Roadmap 3 C7) — the "New city unlocked!" moment.
// Right after a city is unlocked at a travel counter, a short full-screen celebration plays over
// the game: a Bangla title, the city's name, an animated postcard of its skyline and landmarks
// (./postcard.js), confetti and a fanfare. Made to look good in a screen recording for social
// media. It is shown ONCE per city (save.data.flags.cityCelebrated), never pauses the game,
// closes by itself after data/cities.json → unlockMoment.seconds and has a Skip button. The rest
// of the screen lets taps through (the travel menu underneath keeps working).
//
// Listens  city:unlocked { id, price }  (src/features/travel/menu.js)
// Sends    nothing.   Plays the sound unlockMoment.sound (data/audio.json).
// URL      ?celebrate=<city id> replays it once at the start (the owner recording a video).
// Debug    BC.features.get('cityUnlock').show('city3', { force: true })

import { t, pickName, formatMoney } from '../../ui/i18n.js';
import { debug } from '../../core/debug.js';
import { Postcard } from './postcard.js';

let game = null;
let cfg = null;      // data/cities.json
let offs = [];
let live = null;     // the moment on screen: { root, card, confetti, start, raf, timer }

function seenList() {
  const f = (game.save.data.flags ||= {});
  return (f.cityCelebrated ||= []);
}

/** Confetti pieces: a burst from the top corners, then a second smaller one. */
function makeConfetti(count, colors) {
  const pieces = [];
  const add = (n, delay) => {
    for (let i = 0; i < n; i++) {
      const left = Math.random() < 0.5;
      pieces.push({
        x: left ? -0.02 : 1.02, y: 0.15 + Math.random() * 0.2,
        vx: (left ? 1 : -1) * (0.25 + Math.random() * 0.45), vy: -0.35 - Math.random() * 0.45,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, w: 6 + Math.random() * 8, h: 4 + Math.random() * 5,
        color: colors[i % colors.length], delay,
      });
    }
  };
  add(Math.round(count * 0.65), 0.15);
  add(count - Math.round(count * 0.65), 1.4);
  return pieces;
}

function drawConfetti(canvas, pieces, t, dt) {
  const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  c.clearRect(0, 0, W, H);
  for (const p of pieces) {
    if (t < p.delay) continue;
    p.vy += 0.55 * dt;           // gravity (screen heights per second²)
    p.vx *= 1 - 0.6 * dt;        // air
    p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    if (p.y > 1.1) continue;
    c.save();
    c.translate(p.x * W, p.y * H);
    c.rotate(p.r);
    c.scale(1, Math.abs(Math.cos(p.r * 1.7)) + 0.15); // flutter
    c.fillStyle = p.color;
    c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    c.restore();
  }
}

function close() {
  if (!live) return;
  const L = live;
  live = null;
  clearTimeout(L.timer);
  L.root.classList.add('leaving');
  setTimeout(() => { cancelAnimationFrame(L.raf); L.root.remove(); window.removeEventListener('resize', L.resize); }, 450);
}

/**
 * Show the moment for a city. Not again for a city already celebrated, unless `force`.
 * @returns {boolean} shown
 */
function show(id, { price = null, force = false } = {}) {
  const city = (cfg.cities || []).find((c) => c.id === id);
  const M = cfg.unlockMoment || {};
  if (!city || !city.postcard) return false;
  const seen = seenList();
  if (seen.includes(id) && !force) return false;
  if (!seen.includes(id)) seen.push(id);
  game.save.flush?.();
  close();

  const name = pickName(city.name);
  const root = document.createElement('div');
  root.id = 'city-unlock';
  root.dataset.city = id;
  root.innerHTML = `
    <canvas class="cu-confetti"></canvas>
    <div class="cu-stage">
      <div class="cu-title"></div>
      <div class="cu-card">
        <canvas class="cu-postcard"></canvas>
        <div class="cu-stamp"></div>
        <div class="cu-band"><div class="cu-name"></div><div class="cu-icons"></div></div>
      </div>
      <div class="cu-paid"></div>
      <div class="cu-how"></div>
    </div>
    <button type="button" class="cu-skip"></button>`;
  root.querySelector('.cu-title').textContent = `🎉 ${t('cityUnlock.title')} 🎉`;
  root.querySelector('.cu-name').textContent = name;
  root.querySelector('.cu-icons').textContent = city.postcard.icons || '';
  root.querySelector('.cu-stamp').textContent = t('cityUnlock.stamp');
  root.querySelector('.cu-paid').textContent = price ? t('cityUnlock.paid', { price: formatMoney(price) }) : '';
  root.querySelector('.cu-how').textContent = t('cityUnlock.how');
  const skip = root.querySelector('.cu-skip');
  skip.textContent = t('cityUnlock.skip');
  skip.addEventListener('click', close);
  document.body.appendChild(root);

  const seconds = M.seconds || 8;
  const card = new Postcard(root.querySelector('.cu-postcard'), city.postcard, { pan: M.pan ?? 0.12, seconds, seed: id.length * 977 + 13 });
  const confettiCanvas = root.querySelector('.cu-confetti');
  const count = M.confetti?.[game.qualityName] ?? M.confetti?.medium ?? 120;
  const pieces = makeConfetti(count, M.colors || ['#ffd23a', '#ff4fb0', '#5dffb1']);
  const resize = () => {
    card.fit();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    confettiCanvas.width = Math.round(window.innerWidth * dpr);
    confettiCanvas.height = Math.round(window.innerHeight * dpr);
  };
  window.addEventListener('resize', resize);
  resize();

  const start = performance.now();
  let last = start;
  live = { root, card, pieces, resize, raf: 0, timer: setTimeout(close, seconds * 1000) };
  const L = live;
  const frame = (now) => {
    if (live !== L) return;
    const tt = (now - start) / 1000, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    card.draw(tt);
    drawConfetti(confettiCanvas, pieces, tt, dt);
    L.raf = requestAnimationFrame(frame);
  };
  L.raf = requestAnimationFrame(frame);
  game.audio?.play(M.sound || 'reward', { bus: 'sfx' });
  return true;
}

export default {
  id: 'cityUnlock',

  init(g) {
    game = g;
    cfg = g.config.get('cities');
    offs = [g.events.on('city:unlocked', ({ id, price }) => show(id, { price }))];
    const replay = debug.flag('celebrate');
    if (replay) offs.push(g.events.on('game:ready', () => setTimeout(() => show(replay, { force: true }), 600)));
  },

  /** For tools / the console. */
  show,
  close,
  get isOpen() { return !!live; },

  update() {},

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    close();
  },
};
