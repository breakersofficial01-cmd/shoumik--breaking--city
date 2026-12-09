// Validator for data/missions.json (Roadmap 4 M1). Same contract as validators.js: it takes the
// raw file / sheet data and returns { items, defaults, skipped } — a bad row is SKIPPED with a
// reason, never thrown, so one typo can't crash the game (CLAUDE.md rule 2).
//
// It also enforces the mission content rules (CLAUDE.md → Missions), using the guard lists in
// data/missions.json → settings.guard:
//   - no start, step, marker or target at or next to a mosque (or any religious place):
//     a forbidden place id / landmark type / name word, or closer than `minJunctions`
//     road-junction units to one;
//   - real institutions (colleges, hospitals, Police HQ, Sangsad Bhaban) are never the place of
//     an ATTACK step (guard.attackSteps — none exist in M1, the rule is checked already);
//   - no banned words (political, religious, romantic, tear-jerker) in any mission text.
//
//   validateMissions(raw, { places, stepTypes, cityId })
//     places    = content.get('places') (the running city's places)
//     stepTypes = the step types the runner knows (src/features/missions/steps/index.js)
//
// Roadmap 4 M2: rows may name a template (data/missions.json → templates) and fill its blanks
// (src/content/missionTemplates.js expands them first); the seven new step types (race, chase,
// follow, escort, eliminate, survive, photo) carry extra spots (race checkpoints, escort / follow
// destination `to`, photo `subject`) — EVERY spot goes through the same mosque guard; chase and
// eliminate are attack steps (settings.guard.attackSteps), so their place / `target` can never be a
// real institution. `area` = the mission-area fail rule (leave the route too far → fail).
//
// Roadmap 4 M3: `cutscene` and `dialogue` steps are checked by cutsceneValidator.js (every
// position with a place / junction through the same mosque guard; subtitle lines and speaker names
// through the banned-words check). Rows with "debugOnly": true (test missions such as
// story.demo.cutscene) are kept only when validateMissions gets { debug: true } (?debug=1).
//
// Pure JavaScript (no three.js, no DOM): tools/missions-check.js runs it in Node too.

import { expandTemplate } from './missionTemplates.js';
import { cleanScene, sceneTexts } from './cutsceneValidator.js';

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const CORNERS = ['NE', 'NW', 'SE', 'SW'];
const KINDS = ['side', 'story'];
const ITEM_KINDS = ['title', 'vehicle', 'outfit', 'weapon'];

// Steps that need their own place (where they happen / where the target spawns).
const NEEDS_PLACE = ['goto', 'driveTo', 'pickup', 'dropoff', 'chase', 'follow', 'escort', 'eliminate', 'photo'];
// Optional number fields per step type: [field, min, max, whole number?]. Defaults: settings.steps.<type>.
const NUMBERS = {
  race: [['rivals', 0, 4, true], ['rivalSpeed', 0.3, 2]],
  chase: [['flee', 0.3, 3], ['catchDistance', 2, 60], ['catchSec', 0.5, 30], ['escapeDistance', 20, 800], ['escapeSec', 1, 60]],
  follow: [['minDistance', 2, 100], ['maxDistance', 10, 500], ['lostSec', 1, 60], ['spottedSec', 0.5, 30], ['cruise', 0.3, 2]],
  escort: [['maxDamage', 1, 10000]],
  eliminate: [['targets', 1, 6, true]],
  survive: [['seconds', 1, 900], ['startStars', 1, 5, true]],
  photo: [['angle', 5, 90]],
};
// Optional id fields (vehicle types, people archetypes, colours) and { en, bn } text fields.
const IDS = ['vehicle', 'rivalType', 'passenger', 'color'];
const TEXTS = ['passengerName', 'targetName'];

/** { en, bn } with at least one language filled → cleaned copy, else null. */
function text(v) {
  if (isText(v)) return { en: v.trim(), bn: v.trim() };
  if (!v || typeof v !== 'object') return null;
  const out = {};
  if (isText(v.en)) out.en = v.en.trim();
  if (isText(v.bn)) out.bn = v.bn.trim();
  return out.en || out.bn ? { en: out.en || out.bn, bn: out.bn || out.en } : null;
}

/** Where a forbidden place stands, in road-junction units (centre of its landmark block if any). */
function placeCentre(p) {
  const lm = p.landmark;
  if (lm?.block) return [lm.block[0] + 0.5, lm.block[1] + 0.5];
  if (lm?.at) return [lm.at[0], lm.at[1]];
  return [p.col, p.row];
}

/** Build the guard helpers once per validation run. */
function makeGuard(guard, places) {
  const g = guard || {};
  const types = new Set(g.forbiddenTypes || []);
  const ids = new Set(g.forbiddenPlaces || []);
  const words = (g.forbiddenNameWords || []).map((w) => w.toLowerCase());
  const nameHit = (p) => {
    const names = [p.id, p.name?.en, p.name?.bn].filter(isText).map((s) => s.toLowerCase());
    return words.some((w) => names.some((n) => n.includes(w)));
  };
  const forbidden = places.filter((p) => ids.has(p.id) || types.has(p.landmark?.type) || nameHit(p));
  const forbiddenIds = new Set(forbidden.map((p) => p.id));
  const centres = forbidden.map((p) => ({ id: p.id, c: placeCentre(p) }));
  const minJ = isNum(g.minJunctions) ? g.minJunctions : 0.8;
  const attackSteps = new Set(g.attackSteps || []);
  const noAttackIds = new Set(g.noAttackPlaces || []);
  const noAttackTypes = new Set(g.noAttackTypes || []);
  const banned = (g.bannedWords || []).map((w) => w.toLowerCase());
  return {
    forbiddenIds,
    /** The forbidden place within minJunctions of [col, row], or null. */
    near(col, row) {
      for (const f of centres) if (Math.hypot(f.c[0] - col, f.c[1] - row) < minJ) return f.id;
      return null;
    },
    isAttack: (type) => attackSteps.has(type),
    noAttack: (p) => !!p && (noAttackIds.has(p.id) || noAttackTypes.has(p.landmark?.type)),
    /** First banned word found in any of the texts, or null. */
    bannedIn(texts) {
      for (const t of texts) {
        if (!t) continue;
        for (const lang of ['en', 'bn']) {
          const s = (t[lang] || '').toLowerCase();
          const hit = banned.find((w) => s.includes(w));
          if (hit) return hit;
        }
      }
      return null;
    },
  };
}

/**
 * A place reference { place?, at?, corner? } → { spot: { place, at, col, row, corner } } or { error }.
 * `required` = the step must name a place.
 */
function cleanSpot(src, placesById, guard, required, label) {
  const hasPlace = isText(src?.place);
  const hasAt = Array.isArray(src?.at) && src.at.length === 2 && src.at.every(isNum);
  if (!hasPlace && !hasAt) return required ? { error: `${label}: needs a place (id from places.json) or at [col, row]` } : { spot: null };
  let place = null;
  let col;
  let row;
  if (hasPlace) {
    place = placesById.get(src.place.trim());
    if (!place) return { error: `${label}: unknown place "${src.place}"` };
    if (guard.forbiddenIds.has(place.id)) return { error: `${label}: "${place.id}" is a mosque / religious place — missions never go there` };
    col = place.col; row = place.row;
  } else {
    [col, row] = src.at;
  }
  const near = guard.near(col, row);
  if (near) return { error: `${label}: too close to "${near}" (mosque / religious place) — missions keep away from it` };
  const corner = CORNERS.includes(src.corner) ? src.corner : null;
  return { spot: { place: place ? place.id : null, at: place ? null : [col, row], col, row, corner } };
}

/** One step → { value } or { error }. */
function cleanStep(s, i, ctx) {
  const label = `step ${i + 1}`;
  if (!s || typeof s !== 'object') return { error: `${label}: not an object` };
  const type = isText(s.type) ? s.type.trim() : '';
  if (!type) return { error: `${label}: type is empty` };
  const needsPlace = NEEDS_PLACE.includes(type) || ctx.guard.isAttack(type);
  const where = cleanSpot(s, ctx.placesById, ctx.guard, needsPlace, `${label} (${type})`);
  if (where.error) return { error: where.error };
  if (ctx.guard.isAttack(type)) {
    const target = isText(s.target) ? ctx.placesById.get(s.target.trim()) : null;
    const place = where.spot?.place ? ctx.placesById.get(where.spot.place) : null;
    const hit = [place, target].find((p) => ctx.guard.noAttack(p));
    if (hit) return { error: `${label} (${type}): real institutions (${hit.id}) are never attack targets` };
  }
  if (!ctx.stepTypes.has(type)) return { error: `${label}: unknown step type "${type}"` };
  const out = { type, ...(where.spot || {}) };
  if (isNum(s.radius) && s.radius > 0) out.radius = s.radius;
  if (s.timeLimit != null) {
    if (!isNum(s.timeLimit) || s.timeLimit <= 0) return { error: `${label}: timeLimit must be more than 0 seconds` };
    out.timeLimit = s.timeLimit;
  }
  if (s.checkpoint === true) out.checkpoint = true;
  const t = text(s.text);
  if (t) out.text = t;
  if (type === 'pickup' || type === 'dropoff') {
    if (!isText(s.item)) return { error: `${label} (${type}): item is empty` };
    out.item = s.item.trim();
    out.itemName = text(s.itemName) || { en: out.item, bn: out.item };
    if (isNum(s.holdSec) && s.holdSec >= 0) out.holdSec = s.holdSec;
    if (s.onFoot === true) out.onFoot = true;
  }
  if (type === 'wait') {
    if (!isNum(s.seconds) || s.seconds <= 0) return { error: `${label} (wait): seconds must be more than 0` };
    out.seconds = s.seconds;
  }
  if (type === 'enterVehicle' && s.vehicleTypes != null) {
    if (!Array.isArray(s.vehicleTypes) || !s.vehicleTypes.every(isText)) return { error: `${label} (enterVehicle): vehicleTypes must be a list of vehicle ids` };
    out.vehicleTypes = s.vehicleTypes.map((v) => v.trim());
  }
  if (type === 'loseWanted' && s.startStars != null) {
    if (!Number.isInteger(s.startStars) || s.startStars < 1 || s.startStars > 5) return { error: `${label} (loseWanted): startStars must be 1 to 5` };
    out.startStars = s.startStars;
  }
  // ---- M2 step types
  for (const [k, min, max, whole] of NUMBERS[type] || []) {
    if (s[k] == null) continue;
    if (!isNum(s[k]) || s[k] < min || s[k] > max || (whole && !Number.isInteger(s[k]))) return { error: `${label} (${type}): ${k} must be ${whole ? 'a whole number ' : ''}from ${min} to ${max}` };
    out[k] = s[k];
  }
  for (const k of IDS) if (isText(s[k])) out[k] = s[k].trim();
  for (const k of TEXTS) { const tx = text(s[k]); if (tx) out[k] = tx; }
  if (type === 'survive' && !isNum(out.seconds)) return { error: `${label} (survive): seconds must be more than 0` };
  if (type === 'race') {
    if (!Array.isArray(s.checkpoints) || s.checkpoints.length === 0) return { error: `${label} (race): checkpoints list is empty` };
    out.checkpoints = [];
    for (const [ci, cp] of s.checkpoints.entries()) {
      const r = cleanSpot(typeof cp === 'string' ? { place: cp } : cp, ctx.placesById, ctx.guard, true, `${label} (race) checkpoint ${ci + 1}`);
      if (r.error) return { error: r.error };
      out.checkpoints.push(r.spot);
    }
  }
  if (type === 'follow' || type === 'escort') {
    const r = cleanSpot(typeof s.to === 'string' ? { place: s.to } : s.to, ctx.placesById, ctx.guard, true, `${label} (${type}) destination "to"`);
    if (r.error) return { error: r.error };
    out.to = r.spot;
  }
  if (type === 'cutscene' || type === 'dialogue') {
    const err = cleanScene(s, out, `${label} (${type})`, { spot: (src, l) => cleanSpot(src, ctx.placesById, ctx.guard, true, l), text, settings: ctx.settings });
    if (err) return { error: err };
  }
  if (type === 'photo') {
    const subject = isText(s.subject) ? ctx.placesById.get(s.subject.trim()) : null;
    if (!subject) return { error: `${label} (photo): subject must be a place id from places.json` };
    if (ctx.guard.forbiddenIds.has(subject.id) || ctx.guard.near(subject.col, subject.row)) return { error: `${label} (photo): "${subject.id}" is a mosque / religious place — missions never go there` };
    out.subject = subject.id;
  }
  return { value: out };
}

/** row.area: false | true | { radius, warnSec } → { radius, warnSec } or null (settings.area = defaults). */
function cleanArea(area, settings) {
  const A = settings.area || {};
  const on = area === undefined ? A.onByDefault === true : area !== false && area !== null;
  if (!on) return null;
  const o = area && typeof area === 'object' ? area : {};
  return { radius: isNum(o.radius) && o.radius > 20 ? o.radius : A.radius ?? 320, warnSec: isNum(o.warnSec) && o.warnSec > 0 ? o.warnSec : A.warnSec ?? 10 };
}

function cleanReward(r) {
  const cash = isNum(r?.cash) && r.cash >= 0 ? Math.round(r.cash) : 0;
  const out = { cash, repeatCash: isNum(r?.repeatCash) && r.repeatCash >= 0 ? Math.round(r.repeatCash) : null, items: [] };
  for (const [i, it] of (Array.isArray(r?.items) ? r.items : []).entries()) {
    if (!it || !ITEM_KINDS.includes(it.kind) || !isText(it.id)) return { error: `reward item ${i + 1}: needs kind (${ITEM_KINDS.join(' | ')}) and id` };
    if (it.kind === 'vehicle' && !isText(it.type)) return { error: `reward item ${i + 1}: a vehicle needs its type (id from vehicles.json)` };
    out.items.push({ ...it, id: it.id.trim(), name: text(it.name) || { en: it.id, bn: it.id } });
  }
  return { value: out };
}

/**
 * Validate data/missions.json (or the missions tab of the Google Sheet later).
 * @returns {{ items:any[], defaults:object, skipped:{id:string, reason:string}[] }}
 */
export function validateMissions(raw, { places = [], stepTypes = [], cityId = 'breaking', debug = false } = {}) {
  const skipped = [];
  const items = [];
  const settings = raw?.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const list = Array.isArray(raw?.missions) ? raw.missions : [];
  if (!Array.isArray(raw?.missions)) skipped.push({ id: '(file)', reason: '"missions" list is missing' });
  const ctx = {
    placesById: new Map(places.map((p) => [p.id, p])),
    guard: makeGuard(settings.guard, places),
    stepTypes: new Set(stepTypes),
    settings,
  };
  const seen = new Set();
  list.forEach((m0, i) => {
    const label = isText(m0?.id) ? m0.id : `mission #${i + 1}`;
    const skip = (reason) => skipped.push({ id: label, reason });
    if (!m0 || typeof m0 !== 'object') return skip('not an object');
    const ex = expandTemplate(m0, raw.templates);
    if (ex.error) { if (isText(m0.id)) seen.add(m0.id.trim()); return skip(ex.error); }
    const m = ex.row;
    if (!isText(m.id)) return skip('id is empty');
    const id = m.id.trim();
    if (seen.has(id)) return skip('duplicate id');
    seen.add(id);
    if (m.active === false) return; // switched off on purpose: not an error
    if (m.debugOnly === true && !debug) return; // M3: test-only rows need ?debug=1
    const city = isText(m.city) ? m.city.trim() : 'breaking';
    if (city !== cityId) return; // another city's mission (M7): quietly left out here
    const kind = isText(m.kind) ? m.kind.trim() : 'side';
    if (!KINDS.includes(kind)) return skip(`kind must be ${KINDS.join(' or ')}`);
    const title = text(m.title);
    if (!title) return skip('title is empty');
    const brief = text(m.brief);
    const giver = cleanSpot(m.giver || {}, ctx.placesById, ctx.guard, true, 'giver');
    if (giver.error) return skip(giver.error);
    if (!Array.isArray(m.steps) || m.steps.length === 0) return skip('steps list is empty');
    const steps = [];
    for (const [si, s] of m.steps.entries()) {
      const res = cleanStep(s, si, ctx);
      if (res.error) return skip(res.error);
      steps.push(res.value);
    }
    const reward = cleanReward(m.reward);
    if (reward.error) return skip(reward.error);
    const banned = ctx.guard.bannedIn([title, brief, ...steps.flatMap((s) => [s.text, s.itemName, s.passengerName, s.targetName, ...sceneTexts(s)]), ...reward.value.items.map((it) => it.name)]);
    if (banned) return skip(`text uses "${banned}" — no political, religious, romantic or sad content in missions`);
    const lessons = m.unlock?.lessonsPassed;
    items.push({
      id,
      kind,
      template: isText(m.template) ? m.template.trim() : null,
      city,
      title,
      brief: brief || { en: '', bn: '' },
      giver: giver.spot,
      unlock: { lessonsPassed: Number.isInteger(lessons) && lessons > 0 ? lessons : 0 },
      reward: reward.value,
      repeatable: m.repeatable !== false,
      cooldownMin: isNum(m.cooldownMin) && m.cooldownMin >= 0 ? m.cooldownMin : (isNum(settings.defaultCooldownMin) ? settings.defaultCooldownMin : 10),
      timeLimit: isNum(m.timeLimit) && m.timeLimit > 0 ? m.timeLimit : null,
      area: cleanArea(m.area, settings),
      steps,
    });
  });
  return { items, defaults: settings, skipped };
}
