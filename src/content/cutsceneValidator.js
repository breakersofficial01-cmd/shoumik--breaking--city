// Validator for the Roadmap 4 M3 step types `cutscene` and `dialogue` (called by
// missionValidator.js → cleanStep). A bad scene makes its mission row SKIPPED with a reason (never
// thrown). Every position that names a place or a junction goes through the same mosque guard as
// every other mission spot (cleanSpot); offsets are capped (settings.cutscene.maxOffset) so a
// spot can't be pushed onto a mosque next door. Subtitle texts are checked for banned words by
// missionValidator (sceneTexts below). Pure JavaScript: tools/missions-check.js runs it in Node.
//
// FORMAT (positions "pos" and camera shots: src/features/missions/cutsceneShots.js):
// { "type": "cutscene", "place"?: "tsc", "skippable"?: true,
//   "actors": [ { "id": "shoumik", "player": true, "at"?: pos, "face"?: … },
//               { "id": "vendor", "person": "hawker", "at": pos, "face"?: "player" | id | pos | degrees, "act"?: "talk" },
//               { "id": "rick", "vehicle": "rickshaw", "at": pos, "face"?: …, "rider"?: true, "board"?: true } ],
//   "shots": [ { "camera": { "type": "fixed" | "orbit" | "follow" | "pan", … }, "sec"?: 4, "blend"?: 0,
//                "do"?: [ { "actor": "vendor", "at"?: 0.5, "walkTo"?: pos, "run"?: false, "then"?: "wave",
//                           "driveTo"?: pos, "face"?: …, "play"?: "wave" | "talk" | null, "board"?: true } ],
//                "lines"?: [ { "speaker"?: { "bn", "en" }, "text": { "bn", "en" }, "sec"?: 3, "tap"?: false } ] } ],
//   "end"?: { "player"?: pos, "face"?: …, "keep"?: ["vendor"], "stayIn"?: false } }
// { "type": "dialogue", "lines": [ … ], "wait"?: true }
// face in degrees = compass (0 north, 90 east). "player" is always a known actor id.

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const CAMERAS = ['fixed', 'orbit', 'follow', 'pan'];
const SIDES = ['behind', 'beside', 'left', 'front'];
const CAM_NUMBERS = [['radius', 1, 120], ['height', -5, 120], ['speed', -180, 180], ['angle', -360, 360], ['distance', 0.5, 80], ['lead', -20, 20]];

/**
 * Clean a cutscene / dialogue step into `out`. h = { spot(src, label) → { spot } | { error },
 * text(v) → { en, bn } | null, settings } from missionValidator. Returns an error string or null.
 */
export function cleanScene(s, out, label, h) {
  const C = h.settings.cutscene || {};
  const poses = new Set(C.poses || ['wave', 'talk', 'clap', 'shout', 'dance', 'cower', 'sit']);
  const maxOffset = C.maxOffset ?? 40;
  const maxLines = C.maxLines ?? 20;
  const lines = (list, where) => {
    if (!Array.isArray(list) || list.length === 0) return { error: `${where}: lines list is empty` };
    if (list.length > maxLines) return { error: `${where}: too many lines (max ${maxLines})` };
    const res = [];
    for (const [i, l] of list.entries()) {
      const text = h.text(l?.text);
      if (!text) return { error: `${where} line ${i + 1}: text is empty` };
      const o = { text };
      const sp = h.text(l.speaker);
      if (sp) o.speaker = sp;
      if (l.sec != null) { if (!isNum(l.sec) || l.sec < 0.5 || l.sec > 20) return { error: `${where} line ${i + 1}: sec must be from 0.5 to 20` }; o.sec = l.sec; }
      if (l.tap === true) o.tap = true;
      res.push(o);
    }
    return { value: res };
  };
  if (out.type === 'dialogue') {
    const r = lines(s.lines, label);
    if (r.error) return r.error;
    out.lines = r.value;
    if (s.wait === false) out.wait = false;
    return null;
  }

  // ---- cutscene
  const ids = new Set(['player']);
  const pos = (p, where) => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return { error: `${where}: must be a position { place | at | actor, offset?, y? }` };
    const o = {};
    if (p.place != null || p.at != null) {
      const r = h.spot(p, where);
      if (r.error) return r;
      Object.assign(o, r.spot);
    }
    if (p.actor != null) {
      if (!isText(p.actor) || !ids.has(p.actor.trim())) return { error: `${where}: unknown actor "${p.actor}"` };
      o.actor = p.actor.trim();
    }
    if (p.offset != null) {
      if (!Array.isArray(p.offset) || p.offset.length !== 2 || !p.offset.every((v) => isNum(v) && Math.abs(v) <= maxOffset)) return { error: `${where}: offset must be [a, b] metres, each at most ${maxOffset}` };
      o.offset = [...p.offset];
    }
    if (p.y != null) { if (!isNum(p.y) || p.y < -5 || p.y > 120) return { error: `${where}: y must be from -5 to 120 metres` }; o.y = p.y; }
    return { value: o };
  };
  const face = (f, where) => {
    if (f == null) return { value: undefined };
    if (isNum(f)) return { value: f };
    if (isText(f)) return ids.has(f.trim()) ? { value: f.trim() } : { error: `${where}: face "${f}" is not an actor` };
    return pos(f, `${where} face`);
  };
  const pose = (p, where) => (p === null || poses.has(p) ? null : `${where}: unknown pose "${p}" (${[...poses].join(', ')})`);

  // actors
  if (s.actors != null && !Array.isArray(s.actors)) return `${label}: actors must be a list`;
  if ((s.actors || []).length > (C.maxActors ?? 8)) return `${label}: too many actors (max ${C.maxActors ?? 8})`;
  out.actors = [];
  for (const [i, a] of (s.actors || []).entries()) {
    const where = `${label} actor ${i + 1}`;
    if (!a || !isText(a.id)) return `${where}: id is empty`;
    const id = a.id.trim();
    if (ids.has(id)) return `${where}: duplicate actor id "${id}"`;
    const kinds = [a.player === true, isText(a.person), isText(a.vehicle)].filter(Boolean).length;
    if (kinds !== 1) return `${where} (${id}): needs exactly one of "player": true, "person": <archetype>, "vehicle": <type>`;
    const o = { id };
    if (a.player === true) o.player = true;
    if (isText(a.person)) o.person = a.person.trim();
    if (isText(a.vehicle)) o.vehicle = a.vehicle.trim();
    if (a.at != null) { const r = pos(a.at, `${where} (${id}) at`); if (r.error) return r.error; o.at = r.value; }
    else if (!o.player) return `${where} (${id}): needs "at" (where it stands)`;
    ids.add(id);
    const f = face(a.face, `${where} (${id})`);
    if (f.error) return f.error;
    if (f.value !== undefined) o.face = f.value;
    if (a.act != null) { const e = pose(a.act, `${where} (${id}) act`); if (e) return e; o.act = a.act; }
    if (a.rider === false) o.rider = false;
    if (a.board === true) { if (!o.vehicle) return `${where} (${id}): only a vehicle can be boarded`; o.board = true; }
    if (isText(a.lane)) o.lane = a.lane.trim();
    out.actors.push(o);
  }
  const kindOf = (id) => {
    const a = out.actors.find((x) => x.id === id);
    return id === 'player' || a?.player ? 'player' : a?.vehicle ? 'vehicle' : 'person';
  };

  // shots
  if (!Array.isArray(s.shots) || s.shots.length === 0) return `${label}: shots list is empty`;
  if (s.shots.length > (C.maxShots ?? 20)) return `${label}: too many shots (max ${C.maxShots ?? 20})`;
  out.shots = [];
  for (const [i, sh] of s.shots.entries()) {
    const where = `${label} shot ${i + 1}`;
    const cam = sh?.camera;
    if (!cam || !CAMERAS.includes(cam.type)) return `${where}: camera.type must be ${CAMERAS.join(' | ')}`;
    const c = { type: cam.type };
    const need = { fixed: ['from', 'look'], orbit: ['around'], pan: ['from', 'to'], follow: [] }[cam.type];
    for (const k of ['from', 'look', 'to', 'lookTo', 'around']) {
      if (cam[k] == null) { if (need.includes(k)) return `${where}: ${cam.type} camera needs "${k}"`; continue; }
      const r = pos(cam[k], `${where} camera ${k}`);
      if (r.error) return r.error;
      c[k] = r.value;
    }
    if (cam.type === 'follow') {
      if (!isText(cam.actor) || !ids.has(cam.actor.trim())) return `${where}: follow camera needs a known "actor"`;
      c.actor = cam.actor.trim();
      if (cam.side != null && !SIDES.includes(cam.side)) return `${where}: side must be ${SIDES.join(' | ')}`;
      if (cam.side) c.side = cam.side;
    }
    for (const [k, lo, hi] of CAM_NUMBERS) {
      if (cam[k] == null) continue;
      if (!isNum(cam[k]) || cam[k] < lo || cam[k] > hi) return `${where}: camera ${k} must be from ${lo} to ${hi}`;
      c[k] = cam[k];
    }
    const o = { camera: c };
    if (sh.sec != null) { if (!isNum(sh.sec) || sh.sec < 0.3 || sh.sec > 60) return `${where}: sec must be from 0.3 to 60`; o.sec = sh.sec; }
    if (sh.blend != null) { if (!isNum(sh.blend) || sh.blend < 0 || sh.blend > 5) return `${where}: blend must be from 0 to 5 seconds`; o.blend = sh.blend; }
    if (sh.lines != null) { const r = lines(sh.lines, where); if (r.error) return r.error; o.lines = r.value; }
    o.do = [];
    if (sh.do != null && !Array.isArray(sh.do)) return `${where}: do must be a list`;
    for (const [j, d] of (sh.do || []).entries()) {
      const w = `${where} action ${j + 1}`;
      if (!d || !isText(d.actor) || !ids.has(d.actor.trim())) return `${w}: unknown actor "${d?.actor}"`;
      const a = { actor: d.actor.trim() };
      const kind = kindOf(a.actor);
      if (d.at != null) { if (!isNum(d.at) || d.at < 0 || d.at > 60) return `${w}: at must be from 0 to 60 seconds`; a.at = d.at; }
      if (d.walkTo != null) { if (kind === 'vehicle') return `${w}: a vehicle can't walk (use driveTo)`; const r = pos(d.walkTo, `${w} walkTo`); if (r.error) return r.error; a.walkTo = r.value; }
      if (d.driveTo != null) { if (kind !== 'vehicle') return `${w}: only a vehicle can driveTo`; const r = pos(d.driveTo, `${w} driveTo`); if (r.error) return r.error; a.driveTo = r.value; }
      const f = face(d.face, w);
      if (f.error) return f.error;
      if (f.value !== undefined) a.face = f.value;
      for (const k of ['play', 'then']) if (d[k] !== undefined) { const e = pose(d[k], `${w} ${k}`); if (e) return e; a[k] = d[k]; }
      if (d.run === true) a.run = true;
      if (d.board === true) { if (kind !== 'vehicle') return `${w}: only a vehicle can be boarded`; a.board = true; }
      if (d.cruise != null) { if (!isNum(d.cruise) || d.cruise < 0.2 || d.cruise > 2) return `${w}: cruise must be from 0.2 to 2`; a.cruise = d.cruise; }
      o.do.push(a);
    }
    out.shots.push(o);
  }
  // end
  const E = s.end || {};
  out.end = {};
  if (E.player != null) { const r = pos(E.player, `${label} end player`); if (r.error) return r.error; out.end.player = r.value; }
  const f = face(E.face, `${label} end`);
  if (f.error) return f.error;
  if (f.value !== undefined) out.end.face = f.value;
  if (E.keep != null) {
    if (!Array.isArray(E.keep) || !E.keep.every((k) => isText(k) && ids.has(k) && k !== 'player' && kindOf(k) !== 'player')) return `${label}: end.keep must list actor ids (not Shoumik)`;
    out.end.keep = [...E.keep];
  }
  if (E.stayIn === true) out.end.stayIn = true;
  if (s.skippable === false) out.skippable = false;
  return null;
}

/** Every { en, bn } text a scene shows (speaker names + lines), for the banned-words check. */
export function sceneTexts(step) {
  const all = [...(step.lines || []), ...(step.shots || []).flatMap((sh) => sh.lines || [])];
  return all.flatMap((l) => [l.text, l.speaker]);
}
