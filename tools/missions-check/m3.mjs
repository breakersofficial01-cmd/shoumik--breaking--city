// tools/missions-check part A4 (Roadmap 4 M3), Node only: cutscene + dialogue steps.
//   - the demo story mission (story.demo.cutscene) is kept only with debug, and validates;
//   - bad cutscene / dialogue rows are skipped with a reason (never thrown), incl. the mosque guard
//     on every scene position and banned words in subtitles;
//   - camera maths (fixed / orbit / follow / pan, easing) and the scene clock (timed lines,
//     tap to go on, tap-only lines);
//   - the runner with a FAKE director: the cutscene step waits for the scene, clocks + mission
//     area stop during it, Skip → next step, dialogue wait:false goes on at once, a reload in the
//     middle of a scene resumes AFTER it (instant), fail / quit stop the scene.
// Run by tools/missions-check.js.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
let failures = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
globalThis.location = { search: '' };

const { validateMissions } = await imp('src/content/missionValidator.js');
const { validatePlaces } = await imp('src/content/validators.js');
const { STEP_TYPES } = await imp('src/features/missions/steps/index.js');
const { MissionRunner } = await imp('src/features/missions/runner.js');
const { resolvePos, shotPose, SceneClock, lineSeconds, ease } = await imp('src/features/missions/cutsceneShots.js');

const places = validatePlaces(readJson('data/places.json')).items;
const raw = readJson('data/missions.json');
const S = raw.settings;
const C = S.cutscene;
const opts = { places, stepTypes: STEP_TYPES, cityId: 'breaking' };
const BN = /[ঀ-৿]/;

// ---------------------------------------------------------------- data
console.log('-- data + validator');
check(STEP_TYPES.includes('cutscene') && STEP_TYPES.includes('dialogue'), 'step types cutscene + dialogue registered');
const off = validateMissions(raw, opts);
const on = validateMissions(raw, { ...opts, debug: true });
check(!off.items.some((m) => m.id === 'story.demo.cutscene') && off.skipped.length === 0, 'demo story mission is left out without ?debug=1 (not an error)');
const demo = on.items.find((m) => m.id === 'story.demo.cutscene');
check(!!demo && on.skipped.length === 0, `with ?debug=1 the demo validates (${on.items.length} missions, ${on.skipped.length} skipped)`);
check(demo?.kind === 'story' && demo.steps.map((s) => s.type).join(',') === 'cutscene,dialogue,goto', `demo steps: ${demo?.steps.map((s) => s.type).join(', ')}`);
const scene = demo.steps[0];
check(scene.shots.length === 3 && scene.shots.map((s) => s.camera.type).join(',') === 'orbit,follow,fixed', `3 shots: ${scene.shots.map((s) => s.camera.type).join(', ')}`);
check(scene.actors.some((a) => a.vehicle === 'rickshaw' && a.board) && scene.actors.some((a) => a.person), 'demo: Shoumik on a rickshaw + a vendor');
const allLines = [...scene.shots.flatMap((s) => s.lines || []), ...demo.steps[1].lines];
check(allLines.every((l) => BN.test(l.text.bn) && l.text.en) && allLines.filter((l) => l.speaker).every((l) => BN.test(l.speaker.bn)), `every subtitle has Bangla + English (${allLines.length} lines)`);
check(demo.steps[1].wait === false, 'dialogue step "wait": false (talk goes on while he plays)');

// bad rows: one good base row, then one broken thing each
const base = JSON.parse(JSON.stringify(raw.missions.find((m) => m.id === 'story.demo.cutscene')));
delete base.debugOnly;
const row = (id, change) => { const m = JSON.parse(JSON.stringify(base)); m.id = id; change(m.steps[0], m); return m; };
const mosque = places.find((p) => p.landmark?.type === 'mosque');
const bad = [
  row('bad.noShots', (s) => { s.shots = []; }),
  row('bad.camType', (s) => { s.shots[0].camera.type = 'drone'; }),
  row('bad.fixedNoLook', (s) => { delete s.shots[2].camera.look; }),
  row('bad.dupActor', (s) => { s.actors.push({ id: 'vendor', person: 'hawker', at: { place: 'tsc' } }); }),
  row('bad.unknownActor', (s) => { s.shots[0].do = [{ actor: 'ghost', walkTo: { place: 'tsc' } }]; }),
  row('bad.vehicleWalks', (s) => { s.shots[0].do = [{ actor: 'rick', walkTo: { place: 'tsc' } }]; }),
  row('bad.offset', (s) => { s.actors[1].at.offset = [0, 400]; }),
  row('bad.pose', (s) => { s.shots[2].do[0].play = 'moonwalk'; }),
  row('bad.noText', (s) => { s.shots[1].lines[0].text = {}; }),
  row('bad.mosqueCam', (s) => { s.shots[0].camera.around = { place: mosque.id }; }),
  row('bad.mosqueNear', (s) => { s.actors[2].at = { at: mosque.landmark.block.map((v) => v + 0.5) }; }),
  row('bad.banned', (s) => { s.shots[1].lines[0].text = { en: 'My girlfriend is waiting', bn: 'প্রেমিকা অপেক্ষা করছে' }; }),
  row('bad.bannedSpeaker', (s) => { s.shots[1].lines[0].speaker = { en: 'The minister', bn: 'মন্ত্রী' }; }),
  row('bad.keep', (s) => { s.end.keep = ['nobody']; }),
  row('bad.dialogue', (s, m) => { m.steps[1].lines = []; }),
  row('bad.lineSec', (s) => { s.shots[1].lines[0].sec = 99; }),
  row('bad.actorKind', (s) => { s.actors[2] = { id: 'x', person: 'hawker', vehicle: 'cng', at: { place: 'tsc' } }; }),
];
let res;
try { res = validateMissions({ ...raw, missions: [...bad, row('good.scene', () => {})] }, opts); } catch (e) { res = null; check(false, `validator threw: ${e.message}`); }
if (res) {
  check(res.items.length === 1 && res.items[0].id === 'good.scene', `the good scene row is kept (${res.items.map((m) => m.id).join(', ')})`);
  for (const b of bad) {
    const sk = res.skipped.find((x) => x.id === b.id);
    check(!!sk, `${b.id} skipped: ${sk?.reason || 'NOT SKIPPED'}`);
  }
  check(/mosque/.test(res.skipped.find((x) => x.id === 'bad.mosqueCam')?.reason || ''), 'camera orbiting a mosque → refused by the mosque guard');
  check(/mosque/.test(res.skipped.find((x) => x.id === 'bad.mosqueNear')?.reason || ''), 'actor standing next to a mosque → refused');
}

// ---------------------------------------------------------------- camera maths
console.log('-- camera shots + clock');
const actorsAt = { vendor: { x: 10, z: 10, heading: 0 }, car: { x: 0, z: 0, heading: Math.PI / 2 } };
const env = { spot: (s) => ({ x: s.col * 100, z: s.row * 100 }), actor: (id) => actorsAt[id] || null, ground: () => 1, anchor: { x: 5, z: 5 } };
const p1 = resolvePos({ offset: [3, 4] }, env);
check(near(p1.x, 8) && near(p1.z, 1) && near(p1.y, 1), `offset [east 3, north 4] from the anchor → (${p1.x}, ${p1.z})`);
const p2 = resolvePos({ actor: 'vendor', offset: [0, 2], y: 1.5 }, env);
check(near(p2.x, 10) && near(p2.z, 12) && near(p2.y, 2.5), 'actor offset [right, forward] uses the actor\'s heading');
const orbit = shotPose({ type: 'orbit', around: { actor: 'vendor' }, radius: 10, height: 4, speed: 90, angle: 0 }, 1, 4, env, C);
check(near(orbit.pos.x, 20, 1e-6) && near(orbit.pos.z, 10, 1e-6) && near(orbit.pos.y, 5), `orbit: 90°/s after 1 s is due east (${orbit.pos.x.toFixed(2)}, ${orbit.pos.z.toFixed(2)})`);
const follow = shotPose({ type: 'follow', actor: 'car', side: 'behind', distance: 6, height: 2 }, 0, 3, env, C);
check(near(follow.pos.x, -6) && near(follow.pos.z, 0, 1e-9) && follow.look.x > 0, 'follow behind: camera behind the car, looking ahead');
const pan = shotPose({ type: 'pan', from: { offset: [0, 0] }, to: { offset: [10, 0] }, look: { offset: [0, 10] } }, 1, 2, env, C);
check(near(pan.pos.x, 10) && near(ease(0.25), 0.15625), 'pan halfway is half way (eased in and out)');
check(shotPose({ type: 'fixed', from: { actor: 'nobody' }, look: { offset: [0, 0] } }, 0, 1, env, C) === null, 'missing actor → no pose (camera keeps the last one)');
const clock = new SceneClock([{ sec: 2 }, { lines: [{ text: { bn: 'ক', en: 'a' }, sec: 1 }, { text: { bn: 'খ', en: 'b' }, sec: 1 }] }, { lines: [{ text: { bn: 'গ', en: 'c' }, tap: true, sec: 1 }] }], C);
let r = clock.advance(0.016);
check(r.shot === 0 && clock.current.sec === 2, 'clock: shot 1 starts');
for (let i = 0; i < 130; i++) r = clock.advance(0.016);
check(clock.index === 1 && clock.line?.text.en === 'a', 'after 2 s: shot 2, first line');
clock.tap();
clock.advance(0.016);
check(clock.line?.text.en === 'b', 'tap → next line at once');
clock.tap();
clock.advance(0.016);
check(clock.index === 2 && clock.line?.text.en === 'c', 'tap on the last line → next shot');
for (let i = 0; i < 300; i++) clock.advance(0.016);
check(!clock.done && clock.waiting, 'a "tap" line waits (5 s later still on it)');
clock.tap();
r = clock.advance(0.016);
check(clock.done && r.done, 'tap → scene over');
check(lineSeconds({ text: { bn: 'অনেক লম্বা একটা লাইন যেটা পড়তে সময় লাগে', en: '' } }, C) > lineSeconds({ text: { bn: 'হাই', en: 'hi' } }, C), 'line time grows with its length');

// ---------------------------------------------------------------- runner + fake director
console.log('-- runner with a fake director');
function fakeDirector() {
  const d = { scenes: [], stopped: 0, current: null };
  const mk = (step, cinematic, instant) => { const sc = { step, cinematic, instant, done: !!instant, t: 0 }; d.scenes.push(sc); d.current = sc; return sc; };
  d.play = (step, { instant = false } = {}) => mk(step, true, instant);
  d.say = (step, { instant = false } = {}) => mk(step, false, instant);
  d.isDone = (sc) => !sc || sc.done;
  d.skip = () => { if (d.current) d.current.done = true; };
  d.stop = () => { d.stopped++; if (d.current?.cinematic) d.current.done = true; };
  d.tick = (dt) => { const sc = d.current; if (!sc || sc.done) return; sc.t += dt; if (sc.t >= 10) sc.done = true; };
  return d;
}
const pos = (id) => { const p = places.find((x) => x.id === id); return { x: p.col * 100, z: p.row * 100 }; };
const resolve = (s) => (s?.place ? pos(s.place) : null);
const state = (p) => ({ x: p.x, z: p.z, heading: 0, onFoot: true, inVehicle: false, driver: false, vehicleType: null, speed: 0, stars: 0, health: null, vehicleOk: null, photo: false });
const timed = { ...demo, timeLimit: 30, area: { radius: 50, warnSec: 2 } };
const dir = fakeDirector();
const run = new MissionRunner({ settings: S, resolve, describe: {}, cutscene: dir });
run.start(timed);
check(dir.scenes.length === 1 && dir.current.cinematic && !dir.current.instant, 'cutscene step → director.play()');
const far = state({ x: 99999, z: 99999 }); // far outside the mission area
let out = null;
for (let i = 0; i < 60 * 5; i++) { out = run.tick(1 / 60, far) || out; dir.tick(1 / 60); }
check(run.active?.index === 0 && out === null, 'scene still playing after 5 s: same step, no fail');
check(near(run.active.missionLeft, 30, 1e-9) && run.active.outside === 0, 'mission clock + area rule stop during the scene');
check(run.objective(far)?.key === 'mission.obj.cutscene', 'objective during a scene = cutscene (the bar is hidden in the game)');
dir.skip();
out = run.tick(1 / 60, state(pos('tsc')));
check(out?.type === 'step' && run.step.type === 'dialogue' && !dir.current.cinematic, 'Skip → next step (dialogue) → director.say()');
out = run.tick(1 / 60, state(pos('tsc')));
check(out?.type === 'step' && run.step.type === 'goto' && !dir.current.done, 'dialogue "wait": false → goto at once, the lines keep running');
check(run.active.missionLeft < 30, 'mission clock runs again after the scene');
// wait:true dialogue waits
const talky = { ...demo, steps: [{ ...demo.steps[1], wait: true }, demo.steps[2]] };
const dir2 = fakeDirector();
const run2 = new MissionRunner({ settings: S, resolve, describe: {}, cutscene: dir2 });
run2.start(talky);
run2.tick(1, state(pos('tsc')));
check(run2.active.index === 0, 'dialogue (wait) holds the step while the lines play');
dir2.current.done = true;
check(run2.tick(0.1, state(pos('tsc')))?.type === 'step', '…and goes on when they end');
// reload in the middle of the scene → resumes AFTER it
const dir3 = fakeDirector();
const run3 = new MissionRunner({ settings: S, resolve, describe: {}, cutscene: dir3 });
run3.start(demo);
const snap = JSON.parse(JSON.stringify(run3.snapshot()));
const dir4 = fakeDirector();
const run4 = new MissionRunner({ settings: S, resolve, describe: {}, cutscene: dir4 });
run4.start(demo, { from: { ...snap, resumed: true } });
check(dir4.current.instant === true, 'reload during a scene → the scene is only put where it ends (instant)');
check(run4.tick(0.016, state(pos('tsc')))?.type === 'step' && run4.step.type === 'dialogue', '…and the mission goes on after it (no stuck camera)');
// fail / quit stop the scene
const dir5 = fakeDirector();
const run5 = new MissionRunner({ settings: S, resolve, describe: {}, cutscene: dir5 });
run5.start(demo);
run5.fail('died');
check(dir5.stopped === 1 && dir5.current.done, 'a failed mission stops the scene (camera + controls back)');
check(run5.retry() && dir5.scenes.length === 2 && !dir5.current.instant, 'Try again replays the scene from the checkpoint');
// no director (tests / no DOM): scenes end at once
const run6 = new MissionRunner({ settings: S, resolve, describe: {} });
run6.start(demo);
check(run6.tick(0.016, state(pos('tsc')))?.type === 'step', 'without a director a cutscene step ends at once');

console.log(`A4 done: ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
