// Cutscene maths (Roadmap 4 M3): where the camera is in each shot, and the scene's clock
// (shots, subtitle lines, taps). Pure JavaScript — no three.js, no DOM — so
// tools/missions-check.js can test it in Node. The director (cutscene.js) uses it every frame.
//
// A POSITION in the data ("pos" below) is one of:
//   { "place": "tsc", "corner"?: "SE", "offset"?: [east, north], "y"?: 3 }  a place's sidewalk corner
//   { "at": [col, row], "offset"?: …, "y"?: … }                            road-junction units
//   { "actor": "vendor", "offset"?: [right, forward], "y"?: 1.6 }          next to an actor (its own frame)
//   { "offset": [east, north], "y"?: … }                                    from the step's own place
// offset in metres; y = metres above the ground (default 0, camera spots default cameraY).
//
// CAMERA SHOTS (shot.camera.type):
//   fixed   { from: pos, look: pos }                                  a still camera
//   orbit   { around: pos, radius, height, speed (deg/s), angle (deg) } circles a place / actor
//   follow  { actor, side: behind | beside | left | front, distance, height, lead }
//   pan     { from: pos, to: pos, look?: pos, lookTo?: pos }          A → B over the shot (eased)
// Between shots: hard cut by default; shot.blend = seconds to ease from the last view.

const DEG = Math.PI / 180;

/** Smooth ease in and out, 0..1 → 0..1. */
export const ease = (k) => { const x = Math.max(0, Math.min(1, k)); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
export const lerpPos = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });

/**
 * A position spec → world { x, y, z }.
 * env = { spot(spec) → {x,z}|null (place / at), actor(id) → {x,z,heading,y?}|null,
 *         ground(x,z) → y, anchor: {x,z}|null (the step's own place) }
 */
export function resolvePos(spec, env, defaultY = 0) {
  if (!spec) return null;
  let x, z;
  const off = Array.isArray(spec.offset) ? spec.offset : [0, 0];
  if (spec.actor) {
    const a = env.actor(spec.actor);
    if (!a) return null;
    const h = a.heading || 0;
    // right = (-cos h, sin h), forward = (sin h, cos h) — the same frame as the chase camera.
    x = a.x - Math.cos(h) * off[0] + Math.sin(h) * off[1];
    z = a.z + Math.sin(h) * off[0] + Math.cos(h) * off[1];
  } else {
    const base = spec.place || spec.at ? env.spot(spec) : env.anchor;
    if (!base) return null;
    x = base.x + off[0];
    z = base.z - off[1]; // north = -z in the city layout
  }
  return { x, y: env.ground(x, z) + (Number.isFinite(spec.y) ? spec.y : defaultY), z };
}

/**
 * Camera { pos, look } for `cam` at `t` seconds into a shot of `sec` seconds.
 * C = settings.cutscene (default heights / distances). null when a spot cannot be found.
 */
export function shotPose(cam, t, sec, env, C = {}) {
  const camY = C.cameraY ?? 3;
  const lookY = C.lookY ?? 1.4;
  const type = cam?.type || 'fixed';
  if (type === 'fixed') {
    const pos = resolvePos(cam.from, env, camY);
    const look = resolvePos(cam.look, env, lookY);
    return pos && look ? { pos, look } : null;
  }
  if (type === 'orbit') {
    const c = resolvePos(cam.around, env, 0);
    if (!c) return null;
    const a = ((cam.angle ?? 0) + (cam.speed ?? C.orbitSpeed ?? 12) * t) * DEG;
    const r = cam.radius ?? C.orbitRadius ?? 12;
    return {
      pos: { x: c.x + Math.sin(a) * r, y: c.y + (cam.height ?? C.orbitHeight ?? 5), z: c.z + Math.cos(a) * r },
      look: { x: c.x, y: c.y + lookY, z: c.z },
    };
  }
  if (type === 'follow') {
    const a = env.actor(cam.actor);
    if (!a) return null;
    const h = a.heading || 0;
    const fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
    const d = cam.distance ?? C.followDistance ?? 6;
    const side = cam.side || 'behind';
    const [vx, vz] = side === 'beside' ? [rx * d, rz * d] : side === 'left' ? [-rx * d, -rz * d] : side === 'front' ? [fx * d, fz * d] : [-fx * d, -fz * d];
    const y0 = Number.isFinite(a.y) ? a.y : env.ground(a.x, a.z);
    const lead = cam.lead ?? 2;
    return {
      pos: { x: a.x + vx, y: y0 + (cam.height ?? C.followHeight ?? 2.4), z: a.z + vz },
      look: { x: a.x + fx * lead, y: y0 + lookY, z: a.z + fz * lead },
    };
  }
  if (type === 'pan') {
    const k = ease(sec > 0 ? t / sec : 1);
    const a = resolvePos(cam.from, env, camY);
    const b = resolvePos(cam.to, env, camY);
    if (!a || !b) return null;
    const l0 = resolvePos(cam.look || cam.from, env, lookY);
    const l1 = cam.lookTo ? resolvePos(cam.lookTo, env, lookY) : l0;
    if (!l0 || !l1) return null;
    return { pos: lerpPos(a, b, k), look: lerpPos(l0, l1, k) };
  }
  return null;
}

/** Seconds a subtitle line stays up: its own `sec`, else from its length (C.lineBaseSec + C.lineCharSec × letters). */
export function lineSeconds(line, C = {}) {
  if (Number.isFinite(line.sec) && line.sec > 0) return line.sec;
  const len = Math.max(line.text?.bn?.length || 0, line.text?.en?.length || 0);
  return Math.min(C.lineMaxSec ?? 7, (C.lineBaseSec ?? 1.4) + len * (C.lineCharSec ?? 0.055));
}

/**
 * The scene clock. shots = [{ sec?, lines?: [{ speaker, text, sec?, tap? }], … }].
 * A shot lasts `sec` (at least as long as its lines), or as long as its lines when it has none.
 * A `tap: true` line waits for a tap (the clock stops on it); a tap on a timed line jumps to the
 * next line (or ends the shot after its last line). advance() returns what changed this frame.
 */
export class SceneClock {
  constructor(shots, C = {}) {
    this.shots = shots.map((s) => {
      let at = 0;
      const lines = (s.lines || []).map((l) => { const d = lineSeconds(l, C); const o = { ...l, start: at, end: at + d }; at += d; return o; });
      const own = Number.isFinite(s.sec) && s.sec > 0 ? s.sec : 0;
      return { shot: s, lines, sec: Math.max(own, at, own || at ? 0 : C.shotSec ?? 3) };
    });
    this.index = -1;
    this.t = 0;
    this.line = null;
    this.done = this.shots.length === 0;
  }

  get current() { return this.shots[this.index] || null; }

  /** → { shot: index | null (a new shot started), line: line | null | undefined (no change), done } */
  advance(dt) {
    const out = { shot: null, line: undefined, done: false };
    if (this.done) { out.done = true; return out; }
    if (this.index < 0) { this.startShot(0, out); return out; }
    const S = this.current;
    this.t += dt;
    if (this.line?.tap && this.t >= this.line.end) this.t = this.line.end; // hold on a tap line
    this.pickLine(out);
    if (!this.line?.tap && this.t >= S.sec) {
      if (this.index + 1 >= this.shots.length) { this.finish(out); return out; }
      this.startShot(this.index + 1, out);
    }
    return out;
  }

  /** True while the clock waits for a tap. */
  get waiting() { return !!this.line?.tap && this.t >= this.line.end; }

  /** The player tapped the subtitles: next line now (or the end of the shot after the last line). */
  tap() {
    const S = this.current;
    if (!S || this.done) return;
    const i = this.line ? S.lines.indexOf(this.line) : -1;
    const next = i >= 0 ? S.lines[i + 1] : S.lines.find((l) => l.start > this.t);
    if (this.line?.tap) S.lines[i] = this.line = { ...this.line, tap: false };
    this.t = next ? next.start : Math.max(this.t, S.sec);
  }

  startShot(i, out) {
    this.index = i;
    this.t = 0;
    out.shot = i;
    this.pickLine(out);
  }

  pickLine(out) {
    const S = this.current;
    const line = S.lines.find((l) => this.t >= l.start && (this.t < l.end || (l.tap && this.t <= l.end))) || null;
    if (line !== this.line) { this.line = line; out.line = line; }
  }

  finish(out) {
    this.done = true;
    out.done = true;
    if (this.line) { this.line = null; out.line = null; }
  }
}
