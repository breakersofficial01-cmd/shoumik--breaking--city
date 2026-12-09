// tools/missions-check part A3 (Roadmap 4 M2), Node only: templates, the seven new step types
// with a FAKE actors service (cars move in straight lines, nothing is drawn), every side job in
// data/missions.json played to MISSION PASSED by a scripted player, each new fail rule
// (lostRace, escaped, lost, spotted, destroyed, hurt, left), bad template rows and the guards
// (mosque / institution) for the new step types. Run by tools/missions-check.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
let failures = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
globalThis.location = { search: '' };

const { validateMissions } = await imp('src/content/missionValidator.js');
const { expandTemplate } = await imp('src/content/missionTemplates.js');
const { validatePlaces } = await imp('src/content/validators.js');
const { STEP_TYPES } = await imp('src/features/missions/steps/index.js');
const { MissionRunner } = await imp('src/features/missions/runner.js');
const P = await imp('src/features/missions/progress.js');

const places = validatePlaces(readJson('data/places.json')).items;
const raw = readJson('data/missions.json');
const S = raw.settings;
const opts = { places, stepTypes: STEP_TYPES, cityId: 'breaking' };
const real = validateMissions(raw, opts);
const P100 = 100; // fake world: junction (col, row) = (col * 100, row * 100) metres
const pos = (id) => { const p = places.find((x) => x.id === id); return { x: p.col * P100, z: p.row * P100 }; };
// A photo subject stands 50 m south of its junction (in the game: the landmark's centre).
const subjectAt = (id) => ({ x: pos(id).x, z: pos(id).z + 50 });
const resolve = (s) => (s?.place ? pos(s.place) : s?.at ? { x: s.at[0] * P100, z: s.at[1] * P100 } : null);

// ---------------------------------------------------------------- templates
console.log('-- templates');
check(STEP_TYPES.length === 16, `16 step types (M3 added cutscene + dialogue): ${STEP_TYPES.join(', ')}`);
const names = Object.keys(raw.templates || {});
check(['delivery', 'race', 'chase', 'escape', 'fare', 'takedown', 'photo', 'escort'].every((n) => names.includes(n)), `8 templates: ${names.join(', ')}`);
check(real.items.length >= 12 && real.skipped.length === 0, `${real.items.length} missions, ${real.skipped.length} skipped`);
const used = new Set(raw.missions.filter((m) => !m.steps).map((m) => m.template));
check(used.size >= 7, `side jobs made from templates: ${[...used].join(', ')}`);
// every template expands into valid steps with a sample fill
const samples = {
  delivery: { from: 'nilkhet', to: 'farmgate', item: 'x', itemName: { bn: 'জিনিস', en: 'thing' } },
  race: { start: 'banani', checkpoints: ['farmgate', 'karwan-bazar'] },
  chase: { place: 'shahbag', vehicle: 'motorbike', targetName: { bn: 'চোর', en: 'thief' } },
  escape: { hideout: 'hatirjheel' },
  fare: { from: 'farmgate', to: 'banani', passenger: 'office_man', passengerName: { bn: 'যাত্রী', en: 'passenger' } },
  takedown: { place: 'dhanmondi-lake', targetName: { bn: 'গাড়ি', en: 'car' } },
  photo: { spot: 'curzon-hall', subject: 'curzon-hall' },
  escort: { from: 'gulshan', to: 'farmgate', passenger: 'office_man', passengerName: { bn: 'ভাই', en: 'guy' } },
};
const base = { kind: 'side', city: 'breaking', title: { bn: 'পরীক্ষা', en: 'Test' }, giver: { place: 'farmgate' }, reward: { cash: 10 } };
for (const [name, fill] of Object.entries(samples)) {
  const row = { ...base, id: `t.${name}`, template: name, fill };
  const v = validateMissions({ ...raw, missions: [row] }, opts);
  const ex = expandTemplate(row, raw.templates).row;
  check(v.items.length === 1 && v.items[0].steps.length === raw.templates[name].steps.length && !/\{\w+\}/.test(JSON.stringify(ex.steps)), `template "${name}" → ${v.items[0]?.steps.map((s) => s.type).join(', ') || v.skipped[0]?.reason}`);
}
// bad template rows
const badT = [
  ['unknown template', { ...base, id: 'b.t1', template: 'parachute', fill: {} }, /unknown template/],
  ['missing blank', { ...base, id: 'b.t2', template: 'delivery', fill: { from: 'nilkhet' } }, /needs "to"/],
  ['bad place in fill', { ...base, id: 'b.t3', template: 'delivery', fill: { ...samples.delivery, to: 'moon' } }, /unknown place/],
  ['race checkpoint at mosque', { ...base, id: 'b.t4', template: 'race', fill: { start: 'banani', checkpoints: ['farmgate', 'mirpur-mosque'] } }, /mosque/],
  ['escort to mosque', { ...base, id: 'b.t5', template: 'escort', fill: { ...samples.escort, to: 'jatrabari-mosque' } }, /mosque/],
  ['photo of a mosque', { ...base, id: 'b.t6', template: 'photo', fill: { spot: 'farmgate', subject: 'mirpur-mosque' } }, /mosque/],
  ['takedown at Police HQ', { ...base, id: 'b.t7', template: 'takedown', fill: { place: 'police-hq', targetName: { bn: 'ক', en: 'x' } } }, /institution/],
  ['chase at a medical college', { ...base, id: 'b.t8', template: 'chase', fill: { place: 'dhaka-medical', vehicle: 'motorbike', targetName: { bn: 'ক', en: 'x' } } }, /institution/],
  ['takedown at Sangsad Bhaban', { ...base, id: 'b.t9', template: 'takedown', fill: { place: 'sangsad-bhaban', targetName: { bn: 'ক', en: 'x' } } }, /institution/],
  ['follow to near a mosque', { ...base, id: 'b.t10', steps: [{ type: 'follow', place: 'farmgate', to: { at: [17.5, 10.5] } }] }, /too close/],
  ['bad rivals', { ...base, id: 'b.t11', template: 'race', fill: { ...samples.race, rivals: 9 } }, /rivals/],
  ['survive without seconds', { ...base, id: 'b.t12', steps: [{ type: 'survive' }] }, /seconds/],
  ['romance word in fill', { ...base, id: 'b.t13', template: 'fare', fill: { ...samples.fare, passengerName: { bn: 'প্রেমিকা', en: 'girlfriend' } } }, /girlfriend|প্রেমিকা/],
];
let res;
try { res = validateMissions({ ...raw, missions: badT.map((b) => b[1]) }, opts); } catch (e) { res = null; check(false, `validator threw: ${e.message}`); }
for (const [name, row, why] of badT) {
  const hit = res?.skipped.find((s) => s.id === row.id && why.test(s.reason));
  check(!!hit, `bad row "${name}" skipped: ${hit ? hit.reason : (res?.skipped.find((s) => s.id === row.id)?.reason || '(kept!)')}`);
}

// ---------------------------------------------------------------- fake actors + runner helpers
function fakeActors() {
  const items = new Map();
  let n = 1;
  return {
    items,
    speed: 12,
    spawnVehicle(type, p) { const h = n++; items.set(h, { type, x: p.x, z: p.z, ok: true, health: 1000, arrived: false, targets: null, wander: false, cruise: 1 }); return h; },
    drive(h, targets, { cruise } = {}) { const it = items.get(h); it.targets = targets.map((t) => ({ ...t })); it.cruise = cruise ?? 1; return true; },
    wander(h, { cruise } = {}) { const it = items.get(h); it.wander = true; it.cruise = cruise ?? 1; return true; },
    info(h) { const it = items.get(h); return it && !it.person ? { x: it.x, z: it.z, speed: 0, ok: it.ok, health: it.health, arrived: it.arrived } : null; },
    spawnPerson(p) { const h = n++; items.set(h, { person: true, x: p.x, z: p.z }); return h; },
    removePerson(h) { items.delete(h); },
    clear() { items.clear(); },
    /** Move the fake cars: along their targets, or east while wandering. */
    step(dt) {
      for (const it of items.values()) {
        if (it.person || !it.ok) continue;
        const sp = this.speed * it.cruise * dt;
        if (it.targets?.length) {
          const t = it.targets[0];
          const d = Math.hypot(t.x - it.x, t.z - it.z);
          if (d <= sp) { it.x = t.x; it.z = t.z; it.targets.shift(); if (!it.targets.length) it.arrived = true; } else { it.x += ((t.x - it.x) / d) * sp; it.z += ((t.z - it.z) / d) * sp; }
        } else if (it.wander) it.x += sp;
      }
    },
    vehicles() { return [...items.values()].filter((it) => !it.person); },
  };
}
const events = [];
const mkRunner = (actors) => new MissionRunner({
  settings: S, emit: (nm, p) => events.push([nm, p]), resolve, actors,
  describe: { subjectPos: subjectAt, pick: (t) => t?.bn || '' },
});
const st = (o = {}) => ({ x: 0, z: 0, heading: 0, onFoot: true, inVehicle: false, driver: false, vehicleType: null, speed: 0, stars: 0, health: 1000, vehicleOk: true, photo: false, ...o });
const car = { onFoot: false, inVehicle: true, driver: true, vehicleType: 'sedan' };
const faceTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

/**
 * A scripted player that does whatever the current step wants (teleports, sits in a car, faces
 * the subject, wrecks gang cars…). Returns the runner result that ended the mission (or null).
 */
function autoplay(r, actors, maxSec = 900) {
  const dt = 0.25;
  let me = st();
  for (let t = 0; t < maxSec; t += dt) {
    actors.step(dt);
    const a = r.active;
    if (!a) return null;
    const step = r.step;
    const tgt = a.target;
    switch (step.type) {
      case 'enterVehicle': me = st({ ...me, ...car, vehicleType: step.vehicleTypes?.[0] || 'sedan' }); break;
      case 'pickup': case 'dropoff': case 'goto': case 'wait':
        me = st({ ...me, ...(tgt || {}), ...(step.type === 'dropoff' && !step.onFoot ? car : { onFoot: true, inVehicle: false }) }); break;
      case 'driveTo': case 'race': me = st({ ...me, ...car, ...(tgt || {}) }); break;
      case 'loseWanted': case 'survive': me = st({ ...me, stars: a.stepTime < 2 ? 2 : 0 }); break;
      case 'chase': { const v = actors.vehicles()[0]; me = st({ ...me, ...car, ...(v ? { x: v.x + 3, z: v.z } : {}) }); break; }
      case 'follow': { const v = actors.vehicles()[0]; me = st({ ...me, ...car, ...(v ? { x: v.x + 30, z: v.z } : {}) }); break; }
      case 'escort': me = st({ ...me, ...car, ...(tgt || {}) }); break;
      case 'eliminate': for (const v of actors.vehicles()) v.ok = false; me = st({ ...me, ...car }); break;
      case 'photo': { const sub = subjectAt(step.subject); me = st({ ...(tgt || {}), onFoot: true, photo: true }); me.heading = faceTo(me, sub); break; }
      default: break;
    }
    const x = r.tick(dt, me);
    if (x && x.type !== 'step') return x;
  }
  return null;
}

// ---------------------------------------------------------------- every side job to MISSION PASSED
console.log('-- every side job played to success');
const game = { save: { data: { lessons: { a: { best: 3 }, b: { best: 3 }, c: { best: 3 }, d: { best: 3 }, e: { best: 3 } }, classes: {}, owned: { outfits: [] }, missions: null } }, economy: { addCash() {} }, events: { emit: (n, p) => events.push([n, p]) } };
P.missionSave(game.save.data);
for (const m of real.items) {
  const actors = fakeActors();
  const r = mkRunner(actors);
  r.start(m);
  const x = autoplay(r, actors);
  const paid = x?.type === 'done' ? P.payReward(game, m, x.runId, S) : null;
  check(x?.type === 'done' && paid?.paid && paid.cash === m.reward.cash, `${m.id}: MISSION PASSED, ৳${paid?.cash ?? 0}${x?.type === 'fail' ? ` (failed: ${x.reason})` : ''}`);
  check(actors.items.size === 0, `${m.id}: every mission car / person cleared`);
}

// ---------------------------------------------------------------- each new fail rule
console.log('-- fail rules');
const byId = (id) => real.items.find((m) => m.id === id);
const run = (r, actors, fn, sec, dt = 0.25) => { for (let t = 0; t < sec; t += dt) { actors.step(dt); const x = r.tick(dt, fn(t)); if (x && x.type !== 'step') return x; } return null; };
// race: a rival gets there first
{
  const m = byId('side.race.oldDhaka1');
  const actors = fakeActors();
  const r = mkRunner(actors);
  r.start(m);
  run(r, actors, () => st({ ...car, vehicleType: 'rickshaw', ...pos('lalbagh-fort') }), 2);
  check(r.step?.type === 'race' && actors.vehicles().length === 2, `race: 2 rival rickshaws on the grid (${actors.vehicles().length})`);
  check(r.objective(st(car))?.key === 'mission.obj.race', 'race objective shows the checkpoint count');
  const x = run(r, actors, () => st({ ...car, ...pos('lalbagh-fort') }), 400);
  check(x?.type === 'fail' && x.reason === 'lostRace', `race: standing still → ${x?.reason}`);
  check(r.retry(st(car)) && r.step.type === 'driveTo', 'race: Try again → back to the start line');
}
// chase: escapes; wrecking it = caught
{
  const m = byId('side.chase.snatcher1');
  const actors = fakeActors();
  const r = mkRunner(actors);
  r.start(m);
  run(r, actors, () => st(car), 1);
  check(r.step?.type === 'chase' && actors.vehicles().length === 1 && r.active.targetMoving, 'chase: a runaway bike + a moving marker');
  const x = run(r, actors, () => st({ ...car, x: -5000 }), 40);
  check(x?.type === 'fail' && x.reason === 'escaped', `chase: far behind → ${x?.reason}`);
  const r2 = mkRunner(actors);
  r2.start(m);
  run(r2, actors, () => st(car), 1);
  actors.vehicles()[0].ok = false;
  check(run(r2, actors, () => st(car), 1)?.type === 'done', 'chase: wrecking the bike also catches it');
}
// follow: lost / spotted / destroyed
for (const [what, offset, wreck, reason] of [['too far', 500, false, 'lost'], ['too close', 3, false, 'spotted'], ['wrecked', 30, true, 'destroyed']]) {
  const actors = fakeActors();
  const r = mkRunner(actors);
  r.start(byId('side.follow.biryani1'));
  run(r, actors, () => st(car), 1);
  if (wreck) actors.vehicles()[0].ok = false;
  const x = run(r, actors, () => { const v = actors.vehicles()[0]; return st({ ...car, x: (v?.x ?? 0) + offset, z: v?.z ?? 0 }); }, 60);
  check(x?.type === 'fail' && x.reason === reason, `follow: ${what} → ${x?.reason}`);
}
// escort: hurt / destroyed
{
  const m = byId('side.escort.vlogger1');
  for (const [what, o, reason] of [['dented the car', { health: 700 }, 'hurt'], ['car wrecked', { vehicleOk: false }, 'destroyed']]) {
    const actors = fakeActors();
    const r = mkRunner(actors);
    r.start(m);
    run(r, actors, () => st(car), 1);
    const pick = { ...r.active.target }; // the kerb where the vlogger waits
    run(r, actors, () => st({ ...car, ...pick }), 3);
    check(r.active?.phase === 'ride' && [...actors.items.values()].every((it) => !it.person), `escort (${what}): the vlogger got in`);
    const x = run(r, actors, () => st({ ...car, ...pos('gulshan'), ...o }), 2);
    check(x?.type === 'fail' && x.reason === reason, `escort: ${what} → ${x?.reason}`);
  }
}
// survive: the police come; photo: no photo while facing away
{
  const actors = fakeActors();
  const r = mkRunner(actors);
  events.length = 0;
  r.start(byId('side.survive.stunt1'));
  run(r, actors, () => st(car), 1);
  check(r.step?.type === 'survive' && events.some(([n, p]) => n === 'wanted:set' && p.stars === 3), 'survive: 3 police stars come');
  check(r.objective(st({ ...car, stars: 3 }))?.key === 'mission.obj.survive', 'survive objective counts down');
  const ph = mkRunner(fakeActors());
  ph.start(byId('side.photo.curzon1'));
  const spot = { ...ph.active.target };
  const away = faceTo(subjectAt('curzon-hall'), spot); // back to the subject
  check(run(ph, fakeActors(), () => st({ ...spot, heading: away, photo: true }), 2) === null, 'photo: facing away does not count');
  check(ph.objective(st({ ...spot, heading: away }))?.key === 'mission.obj.photoFace', 'photo: "turn to face" objective');
  check(run(ph, fakeActors(), () => st({ ...spot, heading: faceTo(spot, subjectAt('curzon-hall')), photo: true }), 1)?.type === 'done', 'photo: facing it + 📷 = done');
}
// mission area: leaving the route
{
  const m = byId('side.delivery.fuchka1');
  const actors = fakeActors();
  const r = mkRunner(actors);
  r.start(m);
  run(r, actors, () => st({ x: -9000, z: -9000 }), 3);
  check(r.objective(st())?.warn === true && r.objective(st())?.key === 'mission.warn.area', 'area: warning on the objective line');
  const x = run(r, actors, () => st({ x: -9000, z: -9000 }), 20);
  check(x?.type === 'fail' && x.reason === 'left', `area: stayed away → ${x?.reason}`);
}

// ---------------------------------------------------------------- strings for every new key
const strings = readJson('data/strings.json').strings;
const keys = ['mission.obj.race', 'mission.obj.chase', 'mission.obj.follow', 'mission.obj.escortPick', 'mission.obj.escortDrop', 'mission.obj.eliminate', 'mission.obj.survive', 'mission.obj.photoFace', 'mission.obj.photoShoot', 'mission.warn.area', 'mission.action.photo',
  ...['lostRace', 'escaped', 'lost', 'spotted', 'destroyed', 'hurt', 'left'].map((r) => `mission.fail.${r}`)];
check(keys.every((k) => /[ঀ-৿]/.test(strings[k]?.bn || '') && strings[k]?.en), `${keys.length} M2 strings in Bangla + English`);
check(real.items.every((m) => /[ঀ-৿]/.test(m.title.bn) && /[ঀ-৿]/.test(m.brief.bn)), 'every side job has a Bangla title + briefing');

console.log(`A3 done: ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
