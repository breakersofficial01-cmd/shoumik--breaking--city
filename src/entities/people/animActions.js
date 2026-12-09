// Action animations: things a person DOES on top of standing/walking — punch, melee swing,
// aim/shoot, get in/out of a vehicle, dance, get knocked down, cower, shout…
// Each entry of ACTIONS is { fn, duration, mask, fadeIn, fadeOut, loop, hold }:
//   fn(o, u, t, ctx)  fills pose `o`. u = 0..1 progress (timed actions), t = seconds since
//                     the action started, ctx = { side, beat, hipY, variant }.
//   duration          seconds (null = runs until stopped)
//   mask              'full' or 'upper' (upper = legs keep walking)
//   hold              stay on the last frame until stopped (aim, sit, lying down)
// Durations can be overridden per call: animator.play('punch', { duration: 0.4 }).

import { P } from './skeleton.js';
import { idle } from './animLocomotion.js';

const { sin, cos, abs, max, min, PI } = Math;
const clamp01 = (v) => max(0, min(1, v));
const ease = (v) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
const seg = (u, a, b) => ease((u - a) / (b - a));
const lerp = (a, b, w) => a + (b - a) * w;

/** Set one arm. side: 1 = right arm, -1 = left arm. */
function arm(o, side, x, y, z, e) {
  const i = side === 1 ? P.ARX : P.ALX;
  o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = e;
}
function leg(o, side, x, z, k) {
  const i = side === 1 ? P.LRX : P.LLX;
  o[i] = x; o[i + 1] = z; o[i + 2] = k;
}

function punch(o, u, t, ctx) {
  const s = ctx.side || 1;
  const k = seg(u, 0.18, 0.42) * (1 - seg(u, 0.55, 1)); // 0 guard … 1 arm fully out
  o.fill(0);
  o[P.Y] = -0.04; o[P.Z] = 0.1 * k;
  o[P.SX] = 0.1 + 0.12 * k;
  o[P.SY] = s * (-0.22 + 0.72 * k);
  o[P.HY] = -s * 0.3 * k;
  arm(o, s, lerp(-0.85, -1.5, k), lerp(0.4, 0.12, k), 0.1, lerp(2.0, 0.1, k));
  arm(o, -s, -0.9, 0.4, 0.05, 2.05);
  leg(o, -s, -0.32, 0.04, 0.3);
  leg(o, s, 0.26, 0.04, 0.28);
}

function melee(o, u, t, ctx) {
  const s = ctx.side || 1;
  const wind = seg(u, 0, 0.3);
  const k = seg(u, 0.3, 0.5);
  const back = seg(u, 0.7, 1);
  const a = wind * (1 - back);
  o.fill(0);
  o[P.Y] = -0.05 * a; o[P.Z] = 0.12 * k * (1 - back);
  o[P.SX] = lerp(-0.08, 0.26, k) * a;
  o[P.SY] = s * lerp(-0.5, 0.6, k) * a;
  arm(o, s, lerp(-2.35, -0.75, k) * a, lerp(-0.2, 0.9, k) * a, lerp(0.55, -0.05, k) * a, lerp(1.0, 0.22, k) * a);
  arm(o, -s, -0.5 * a, 0.3 * a, 0.25 * a, 1.2 * a);
  leg(o, -s, -0.3 * a, 0.05, 0.3 * a);
  leg(o, s, 0.24 * a, 0.05, 0.25 * a);
}

function aim(o) {
  o.fill(0);
  o[P.SY] = 0.14; o[P.SX] = 0.04; o[P.HY] = -0.12;
  arm(o, 1, -1.5, 0.12, 0.02, 0.06);
  arm(o, -1, -1.3, 0.78, 0.0, 0.6);
}

function shoot(o, u) {
  const kick = (1 - clamp01(u)) ** 2;
  aim(o);
  o[P.ARX] -= 0.24 * kick; o[P.ER] += 0.3 * kick;
  o[P.ALX] -= 0.16 * kick;
  o[P.SX] -= 0.06 * kick; o[P.HX] = -0.05 * kick;
}

/** Seated (driving). The vehicle code places the hips; arms rest on the wheel. */
function sit(o, u, t, ctx) {
  o.fill(0);
  o[P.Y] = 0.48 - (ctx.hipY || 0.92);
  o[P.SX] = -0.08;
  leg(o, 1, -1.42, 0.08, 1.45);
  leg(o, -1, -1.42, 0.08, 1.45);
  arm(o, 1, -1.05, 0.25, 0.05, 0.65);
  arm(o, -1, -1.05, 0.25, 0.05, 0.65);
}

const _sit = new Float32Array(25);
function enterVehicle(o, u, t, ctx) {
  const s = ctx.side || -1;                 // which arm opens the door
  const reach = seg(u, 0, 0.25) * (1 - seg(u, 0.35, 0.6));
  const inn = seg(u, 0.3, 1);
  idle(o, t);
  sit(_sit, 1, t, ctx);
  for (let i = 0; i < o.length; i++) o[i] = lerp(o[i], _sit[i], inn);
  o[P.SX] += 0.5 * sin(PI * inn);          // duck under the roof
  const i = s === 1 ? P.ARX : P.ALX;
  o[i] = lerp(o[i], -1.25, reach); o[i + 3] = lerp(o[i + 3], 0.35, reach);
}
const exitVehicle = (o, u, t, ctx) => enterVehicle(o, 1 - u, t, ctx);

// ---- dancing. `beat` counts beats of the music, so everybody moves in time.
function dance1(o, b) { // two-step bounce, fists pumping
  const s = sin(PI * b);
  const p = sin(2 * PI * b);
  o.fill(0);
  o[P.Y] = -abs(s) * 0.07 - 0.03;
  o[P.RZ] = s * 0.09; o[P.SZ] = -s * 0.12; o[P.HZ] = s * 0.1;
  o[P.SX] = 0.08;
  arm(o, 1, -0.7 + p * 0.35, 0.35, 0.15, 1.6);
  arm(o, -1, -0.7 - p * 0.35, 0.35, 0.15, 1.6);
  leg(o, 1, -0.1, 0.06 + max(0, s) * 0.28, 0.25 + max(0, s) * 0.3);
  leg(o, -1, -0.1, 0.06 + max(0, -s) * 0.28, 0.25 + max(0, -s) * 0.3);
}
function dance2(o, b) { // hands in the air, swaying
  const s = sin(PI * b);
  const c = cos(PI * b);
  o.fill(0);
  o[P.Y] = -abs(c) * 0.05 - 0.02;
  o[P.RZ] = -s * 0.12; o[P.SZ] = s * 0.2; o[P.HZ] = s * 0.08; o[P.HX] = -0.12;
  arm(o, 1, -2.7, 0.1, 0.35 - s * 0.35, 0.35 + abs(c) * 0.3);
  arm(o, -1, -2.7, 0.1, 0.35 + s * 0.35, 0.35 + abs(c) * 0.3);
  leg(o, 1, 0, 0.1, 0.18 + abs(c) * 0.2);
  leg(o, -1, 0, 0.1, 0.18 + abs(c) * 0.2);
}
function dance3(o, b) { // twist / shuffle
  const s = sin(PI * b);
  const q = sin(2 * PI * b);
  o.fill(0);
  o[P.Y] = -0.09 - abs(q) * 0.03;
  o[P.RY] = s * 0.45; o[P.SY] = -s * 0.75; o[P.HY] = s * 0.3;
  o[P.SX] = 0.12;
  arm(o, 1, s * 0.8 - 0.2, 0.3, 0.3, 1.3);
  arm(o, -1, -s * 0.8 - 0.2, 0.3, 0.3, 1.3);
  leg(o, 1, -0.25 + q * 0.15, 0.1, 0.5);
  leg(o, -1, -0.25 - q * 0.15, 0.1, 0.5);
}
const DANCES = [dance1, dance2, dance3];
/** ctx.variant picks one move; without it the moves change every 8 beats. */
function dance(o, u, t, ctx) {
  const b = ctx.beat ? ctx.beat() : t * 2;
  const v = ctx.variant ?? Math.floor(b / 8);
  DANCES[((v % 3) + 3) % 3](o, b);
}

/** The lying pose every fall ends in (on the back, limbs loose). w = 0 standing .. 1 lying. */
function lying(o, w, ctx) {
  o.fill(0);
  o[P.RX] = -1.5 * w;
  o[P.Y] = -((ctx.hipY || 0.92) - 0.15) * w;
  o[P.SX] = -0.3 * sin(PI * w);
  o[P.HX] = -0.15 * w;
  arm(o, 1, -0.25 * w, 0, 1.15 * w, 0.2);
  arm(o, -1, -0.15 * w, 0, 0.9 * w, 0.35);
  leg(o, 1, -0.1 * w, 0.2 * w, 0.2 * w);
  leg(o, -1, 0.05 * w, 0.14 * w, 0.05);
}

// Knocked down. ctx.variant picks how (2026-12-01, hit by a vehicle — the pedestrians feature
// picks it from the impact speed; the flight itself is a physics arc on the person's position):
//   0 / none  simple fall onto the back (punches, blasts — as before)
//   1 stumble   shoved by a slow car: staggers back with flailing arms, then sits down hard and rolls back
//   2 knockBack thrown back: jack-knifed in the air (arms and legs forward), lands on the back
//   3 flip      thrown up and over: a full somersault with tucked limbs, lands sprawled
// All of them end in the same lying pose, so getUp (below) works after any of them.
function down(o, u, t, ctx) {
  const v = ctx.variant || 0;
  if (v === 1) return stumble(o, u, ctx);
  if (v === 2) return knockBack(o, u, ctx);
  if (v === 3) return flip(o, u, ctx);
  lying(o, seg(u, 0, 1), ctx);
}

function stumble(o, u, ctx) {
  const st = seg(u, 0, 0.55), fallW = seg(u, 0.5, 1);
  const wob = sin(u * 26) * (1 - fallW);
  lying(o, fallW, ctx);
  // Staggering back: leaning back, stepping, arms windmilling (fades out as he goes down).
  const k = 1 - fallW;
  o[P.RX] += -0.32 * st * k + wob * 0.06;
  o[P.RZ] += wob * 0.1;
  o[P.SX] += 0.25 * st * k;
  o[P.Y] += -0.08 * st * k;
  o[P.ARX] += (-1.6 + sin(u * 20) * 0.9) * k; o[P.ARY] += 0.7 * k;
  o[P.ALX] += (-1.4 - sin(u * 20 + 1.5) * 0.9) * k; o[P.ALY] += -0.7 * k;
  o[P.LRX] += sin(u * 18) * 0.5 * k; o[P.KR] += abs(sin(u * 18)) * 0.6 * k;
  o[P.LLX] += -sin(u * 18) * 0.5 * k; o[P.KL] += abs(cos(u * 18)) * 0.6 * k;
}

function knockBack(o, u, ctx) {
  const air = seg(u, 0, 0.25) * (1 - seg(u, 0.6, 0.9));     // jack-knife while flying
  lying(o, seg(u, 0.05, 0.75), ctx);
  o[P.SX] += 0.6 * air; o[P.HX] += 0.4 * air;
  o[P.ARX] += -1.3 * air; o[P.ARY] += 0.4 * air; o[P.ER] += 0.4 * air;
  o[P.ALX] += -1.2 * air; o[P.ALY] += -0.4 * air; o[P.EL] += 0.5 * air;
  o[P.LRX] += -1.0 * air; o[P.LLX] += -0.8 * air;
  o[P.KR] += 0.5 * air; o[P.KL] += 0.7 * air;
}

function flip(o, u, ctx) {
  const tuck = seg(u, 0.05, 0.3) * (1 - seg(u, 0.65, 0.9));
  const spin = seg(u, 0, 0.8);
  lying(o, seg(u, 0.55, 0.9), ctx);
  if (spin < 1) o[P.RX] += -2 * PI * spin;                    // a full turn head-over-heels, then lying
  o[P.Y] += 0.25 * tuck;
  o[P.SX] += 0.5 * tuck; o[P.HX] += 0.3 * tuck;
  leg(o, 1, -1.5 * tuck + o[P.LRX] * (1 - tuck), o[P.LRZ], 2.0 * tuck + o[P.KR] * (1 - tuck));
  leg(o, -1, -1.4 * tuck + o[P.LLX] * (1 - tuck), o[P.LLZ], 1.9 * tuck + o[P.KL] * (1 - tuck));
  o[P.ARX] += -1.0 * tuck; o[P.ALX] += -1.0 * tuck; o[P.ER] += 1.2 * tuck; o[P.EL] += 1.2 * tuck;
}

/** Getting up from the lying pose: sit up with hands on the ground, then stand. */
function getUp(o, u, ctx) {
  const sitUp = seg(u, 0, 0.45), stand = seg(u, 0.45, 1);
  lying(o, 1 - sitUp, ctx);
  const hipY = ctx.hipY || 0.92;
  const crouch = sitUp * (1 - stand);
  o[P.RX] += 0.25 * crouch;
  o[P.Y] = lerp(o[P.Y], -(hipY - 0.45), crouch);
  o[P.SX] += 0.45 * crouch;
  o[P.LRX] += -1.3 * crouch; o[P.KR] += 1.9 * crouch;
  o[P.LLX] += -1.1 * crouch; o[P.KL] += 1.7 * crouch;
  o[P.ARX] += 0.3 * crouch; o[P.ARY] += 0.35 * crouch;
  o[P.ALX] += 0.3 * crouch; o[P.ALY] += -0.35 * crouch;
}

function cower(o, u, t) {
  const tr = sin(t * 23) * 0.02;
  o.fill(0);
  o[P.Y] = -0.43;
  o[P.SX] = 0.55 + tr; o[P.HX] = 0.4;
  leg(o, 1, -1.3, 0.1, 2.0);
  leg(o, -1, -1.3, 0.1, 2.0);
  arm(o, 1, -2.5 + tr, 0.6, 0.2, 2.0);
  arm(o, -1, -2.5 - tr, 0.6, 0.2, 2.0);
}

function shout(o, u, t) {
  const w = sin(t * 10);
  o.fill(0);
  o[P.SX] = -0.06; o[P.HX] = -0.12;
  arm(o, 1, -2.65, 0, 0.3 + w * 0.22, 0.4);
  arm(o, -1, -0.3, 0.2, 0.2, 0.9);
}

function hit(o, u) {
  const k = sin(PI * clamp01(u));
  o.fill(0);
  o[P.Z] = -0.07 * k;
  o[P.SX] = -0.32 * k; o[P.HX] = -0.28 * k; o[P.SY] = 0.22 * k;
  arm(o, 1, -0.35 * k, 0, 0.55 * k, 0.5 * k);
  arm(o, -1, -0.35 * k, 0, 0.55 * k, 0.5 * k);
  leg(o, 1, 0.2 * k, 0.05, 0.25 * k);
}

function clap(o, u, t, ctx) {
  const b = ctx.beat ? ctx.beat() : t * 2;
  const c = abs(sin(PI * b));
  o.fill(0);
  o[P.Y] = -c * 0.025; o[P.SZ] = sin(PI * b * 0.5) * 0.06;
  arm(o, 1, -0.95, 0.5 + c * 0.3, 0.05, 1.5);
  arm(o, -1, -0.95, 0.5 + c * 0.3, 0.05, 1.5);
}

// ---- Roadmap 3 C4: the band on a live-music restaurant stage (in time with ctx.beat).
function sing(o, u, t, ctx) { // right hand holds the mic at the mouth, left arm sways
  const b = ctx.beat ? ctx.beat() : t * 2;
  const s = sin(PI * b * 0.5);
  o.fill(0);
  o[P.Y] = -abs(sin(PI * b)) * 0.03; o[P.SZ] = s * 0.08; o[P.HZ] = s * 0.12; o[P.HX] = -0.08;
  arm(o, 1, -1.35, 0.55, 0.1, 2.1);
  arm(o, -1, -0.9 - abs(s) * 0.9, 0.35, 0.3 + s * 0.2, 0.5);
  leg(o, 1, 0.05, 0.08, 0.12 + max(0, s) * 0.12);
  leg(o, -1, -0.05, 0.08, 0.12 + max(0, -s) * 0.12);
}
function guitar(o, u, t, ctx) { // left hand on the neck, right hand strums on every beat
  const b = ctx.beat ? ctx.beat() : t * 2;
  const st = sin(PI * 2 * b);
  o.fill(0);
  o[P.Y] = -abs(sin(PI * b)) * 0.04; o[P.SX] = 0.1; o[P.HX] = 0.12 + abs(st) * 0.06;
  arm(o, -1, -1.0, 0.75, 0.2, 0.9);
  arm(o, 1, -0.55 + st * 0.18, 0.55, 0.05, 1.7);
  leg(o, 1, 0.1, 0.12, 0.15);
  leg(o, -1, -0.12, 0.1, 0.2 + abs(sin(PI * b)) * 0.15);
}
function keys(o, u, t, ctx) { // both hands forward on the keys, fingers bob
  const b = ctx.beat ? ctx.beat() : t * 2;
  const q = sin(PI * 4 * b);
  o.fill(0);
  o[P.SX] = 0.15; o[P.HX] = 0.15 + abs(sin(PI * b)) * 0.08; o[P.SZ] = sin(PI * b * 0.5) * 0.06;
  arm(o, 1, -1.0 + q * 0.06, 0.3, 0.1, 1.45);
  arm(o, -1, -1.0 - q * 0.06, 0.3, 0.1, 1.45);
}
function drums(o, u, t, ctx) { // sitting on the stool, sticks hit in turn
  const b = ctx.beat ? ctx.beat() : t * 2;
  const r = abs(sin(PI * 2 * b)), l = abs(sin(PI * 2 * b + PI / 2));
  sit(o, 1, t, ctx);
  o[P.SX] = 0.12; o[P.HX] = 0.1 + r * 0.05;
  arm(o, 1, -0.75 - r * 0.6, 0.35, 0.1, 1.2 + r * 0.4);
  arm(o, -1, -0.75 - l * 0.6, 0.35, 0.1, 1.2 + l * 0.4);
}

// ---- Roadmap 4 M3: cutscene poses.
function wave(o, u, t) { // right hand up high, waving side to side
  const k = seg(u, 0, 0.15) * (1 - seg(u, 0.85, 1));
  const w = sin(t * 9);
  o.fill(0);
  o[P.HX] = -0.05 * k; o[P.SZ] = 0.04 * k;
  arm(o, 1, -2.7 * k, 0, 0.35 + w * 0.3 * k, 0.5 * k);
  arm(o, -1, 0, 0, 0.08, 0.15);
}

function talk(o, u, t) { // chatting: both hands move a little, head nods
  const a = sin(t * 3.1), b = sin(t * 4.3 + 1);
  o.fill(0);
  o[P.HX] = 0.05 * sin(t * 5); o[P.HY] = 0.1 * sin(t * 1.7); o[P.SY] = 0.05 * a;
  arm(o, 1, -0.55 + b * 0.25, 0.3, 0.12, 1.3 + a * 0.3);
  arm(o, -1, -0.35 + a * 0.15, 0.2, 0.1, 1.0 + b * 0.2);
}

export const ACTIONS = {
  punch:        { fn: punch, duration: 0.42, mask: 'full', fadeIn: 0.06, fadeOut: 0.16 },
  melee:        { fn: melee, duration: 0.62, mask: 'full', fadeIn: 0.06, fadeOut: 0.18 },
  aim:          { fn: aim, duration: null, mask: 'upper', fadeIn: 0.14, fadeOut: 0.2 },
  shoot:        { fn: shoot, duration: 0.22, mask: 'upper', fadeIn: 0.02, fadeOut: 0.1, hold: true },
  enterVehicle: { fn: enterVehicle, duration: 0.9, mask: 'full', fadeIn: 0.1, fadeOut: 0.2, hold: true },
  exitVehicle:  { fn: exitVehicle, duration: 0.8, mask: 'full', fadeIn: 0.05, fadeOut: 0.25 },
  sit:          { fn: sit, duration: null, mask: 'full', fadeIn: 0.15, fadeOut: 0.2 },
  dance:        { fn: dance, duration: null, mask: 'full', fadeIn: 0.25, fadeOut: 0.25 },
  down:         { fn: down, duration: 0.45, mask: 'full', fadeIn: 0.05, fadeOut: 0.7, hold: true },
  getUp:        { fn: getUp, duration: 1.1, mask: 'full', fadeIn: 0.02, fadeOut: 0.25 },
  cower:        { fn: cower, duration: null, mask: 'full', fadeIn: 0.25, fadeOut: 0.35 },
  shout:        { fn: shout, duration: 1.4, mask: 'upper', fadeIn: 0.15, fadeOut: 0.3 },
  hit:          { fn: hit, duration: 0.4, mask: 'full', fadeIn: 0.04, fadeOut: 0.15 },
  clap:         { fn: clap, duration: null, mask: 'upper', fadeIn: 0.2, fadeOut: 0.25 },
  sing:         { fn: sing, duration: null, mask: 'full', fadeIn: 0.2, fadeOut: 0.25 },
  guitar:       { fn: guitar, duration: null, mask: 'full', fadeIn: 0.2, fadeOut: 0.25 },
  keys:         { fn: keys, duration: null, mask: 'upper', fadeIn: 0.2, fadeOut: 0.25 },
  drums:        { fn: drums, duration: null, mask: 'full', fadeIn: 0.2, fadeOut: 0.25 },
  wave:         { fn: wave, duration: 1.8, mask: 'upper', fadeIn: 0.15, fadeOut: 0.25 },
  talk:         { fn: talk, duration: null, mask: 'upper', fadeIn: 0.2, fadeOut: 0.3 },
};

export const ACTION_NAMES = Object.keys(ACTIONS);
