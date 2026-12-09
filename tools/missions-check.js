// Missions check (Roadmap 4 M1) for Claude sessions (not part of the game).
//
// PART A — Node only, always runs (no browser, no three.js):
//   data/missions.json loads and validates; bad rows are skipped with a reason and never throw
//   (missing title, unknown step type / place, a step / giver / at-spot at or next to a mosque,
//   an attack step aimed at an institution, banned words, duplicate id, bad timeLimit, a broken file);
//   both test missions are played to success and to failure in the real runner + step code;
//   retry from the checkpoint; rewards paid once (items once ever, repeats smaller, the same run
//   never twice); save / load in the middle of a mission; save v8 → v9 migration; unlock rules;
//   Bangla text (strings + mission rows + timer digits).
//
// PART A2 — the missions FEATURE glue in Node (tools/missions-check/glue.mjs, a stub three.js and
//   a tiny fake DOM): start rings + pins, locked / open card, unlock toast, objective + Bangla timer,
//   GPS, result screen, rewards once, busted → failed → Try again, quit, reload mid-mission.
//
// PART A3 — M2 in Node (tools/missions-check/m2.mjs): the 8 templates, bad template rows, guards
//   for the new step types, every side job played to MISSION PASSED by a scripted player with fake
//   cars, each new fail rule (lostRace, escaped, lost, spotted, destroyed, hurt, left).
//
// PART A4 — M3 in Node (tools/missions-check/m3.mjs): cutscene + dialogue validation, bad scene rows
//   skipped with a reason, the mosque guard on scene positions, banned words in subtitles, camera
//   maths + the scene clock, the runner with a fake director (clocks stop, skip, resume after a reload).
//
// PART B — the game in a headless browser (needs --three <dir with three@0.170.0>):
//   start rings + map pins, locked card ("study first"), unlock after lessons, start card, objective
//   line, timer, the delivery played to MISSION PASSED (+৳ in Bangla digits), the big map with the
//   mission pin, the escape mission: police stars, fail on time, Try again, quit, save + reload in
//   the middle of a mission (resumes), and no console errors. Screenshots in --out.
//   Part B2 (tools/missions-check/browser-m2.js, M2): the map with every start pin, a race against
//   AI rickshaws, the snatcher chase, the Curzon Hall photo (📷 button), the mission-area warning
//   and fail, the gang-car takedown.
//   Part B3 (tools/missions-check/browser-m3.js, M3): the demo cutscene (letterbox, subtitles,
//   HUD hidden, controls blocked, Shoumik on a rickshaw), pause + rotate mid-scene, Skip (Space and
//   the button), camera / HUD / controls back, played to the end, reload mid-scene.
//
//   node tools/missions-check.js [--three <dir>] [--out shots] [--only unit|game|cutscene] [--quality low]

const http = require('http');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = path.resolve(arg('out', 'shots'));
const only = arg('only', null);
const quality = arg('quality', 'low');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);

let failures = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const BN = /[ঀ-৿]/;
const BN_DIGIT = /[০-৯]/;

// ------------------------------------------------------------------ PART A (Node)
async function unit() {
  console.log('\n== A. mission core in Node ==');
  // Browser globals the imported modules touch at load / in i18n.
  const store = new Map();
  globalThis.location = { search: '' };
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.document = { documentElement: { style: { setProperty() {} } }, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} };
  globalThis.window = { addEventListener() {}, removeEventListener() {} };

  const { validateMissions } = await imp('src/content/missionValidator.js');
  const { validatePlaces } = await imp('src/content/validators.js');
  const { STEP_TYPES } = await imp('src/features/missions/steps/index.js');
  const { MissionRunner } = await imp('src/features/missions/runner.js');
  const P = await imp('src/features/missions/progress.js');
  const { initI18n, t } = await imp('src/ui/i18n.js');
  const { clock } = await imp('src/features/missions/ui.js');

  const places = validatePlaces(readJson('data/places.json')).items;
  const raw = readJson('data/missions.json');
  const S = raw.settings;
  const opts = { places, stepTypes: STEP_TYPES, cityId: 'breaking' };

  // 1. the real file
  const real = validateMissions(raw, opts);
  check(real.items.length >= 2 && real.skipped.length === 0, `data/missions.json: ${real.items.length} missions, ${real.skipped.length} skipped`);
  check(STEP_TYPES.slice(0, 7).join(',') === 'goto,enterVehicle,driveTo,pickup,dropoff,wait,loseWanted', `step types: ${STEP_TYPES.join(', ')}`);
  for (const m of real.items) check(m.steps.every((s) => STEP_TYPES.includes(s.type)), `${m.id}: every step type is known`);
  check(validateMissions(raw, { ...opts, cityId: 'city2' }).items.length === 0, 'City 2 gets no Breaking City missions');

  // 2. bad rows: skipped with a reason, never thrown; good rows kept
  const good = raw.missions[0];
  const mosques = places.filter((p) => p.landmark?.type === 'mosque');
  check(mosques.length >= 2, `places has ${mosques.length} mosques to guard`);
  const jm = mosques.find((p) => p.id === 'jatrabari-mosque') || mosques[0];
  const step = (o) => ({ ...good, steps: [{ type: 'goto', place: 'farmgate' }, o] });
  const bad = [
    ['no-title', { ...good, id: 'bad.notitle', title: null }, /title/],
    ['unknown-step', { ...good, id: 'bad.step', steps: [{ type: 'fly', place: 'farmgate' }] }, /unknown step type/],
    ['unknown-place', { ...good, id: 'bad.place', steps: [{ type: 'goto', place: 'nowhere' }] }, /unknown place/],
    ['mosque-step', { ...step({ type: 'goto', place: mosques[0].id }), id: 'bad.mosque' }, /mosque/],
    ['mosque-near', { ...step({ type: 'goto', at: [jm.landmark.block[0] + 0.3, jm.landmark.block[1] + 0.6] }), id: 'bad.mosqueNear' }, /too close/],
    ['mosque-corner', { ...step({ type: 'driveTo', at: [jm.landmark.block[0], jm.landmark.block[1]] }), id: 'bad.mosqueCorner' }, /too close/],
    ['mosque-giver', { ...good, id: 'bad.giver', giver: { place: mosques[1 % mosques.length].id } }, /mosque/],
    ['mosque-wait', { ...step({ type: 'wait', seconds: 3, place: mosques[0].id }), id: 'bad.wait' }, /mosque/],
    ['attack-police', { ...step({ type: 'eliminate', place: 'police-hq' }), id: 'bad.attack' }, /institution/],
    ['attack-college', { ...step({ type: 'chase', place: 'farmgate', target: 'notre-dame' }), id: 'bad.attack2' }, /institution/],
    ['banned-en', { ...good, id: 'bad.words', brief: { en: 'Take your girlfriend on a ride', bn: 'ঘুরতে যাও' } }, /girlfriend/],
    ['banned-bn', { ...good, id: 'bad.words2', title: { en: 'Run', bn: 'নির্বাচন দৌড়' } }, /নির্বাচন/],
    ['bad-time', { ...step({ type: 'goto', place: 'farmgate', timeLimit: -5 }), id: 'bad.time' }, /timeLimit/],
    ['bad-wait', { ...step({ type: 'wait' }), id: 'bad.wait2' }, /seconds/],
    ['no-steps', { ...good, id: 'bad.nosteps', steps: [] }, /steps/],
    ['bad-item', { ...good, id: 'bad.item', reward: { cash: 10, items: [{ kind: 'vehicle', id: 'x' }] } }, /vehicle needs its type/],
    ['dupe', { ...good }, /duplicate/],
    ['not-object', 'oops', /not an object/],
  ];
  const mixed = { ...raw, missions: [...raw.missions, ...bad.map((b) => b[1])] };
  let res = null;
  let threw = false;
  try { res = validateMissions(mixed, opts); } catch (e) { threw = e; }
  check(!threw, 'validator never throws on bad rows');
  check(res && res.items.length === real.items.length, `good rows kept (${res?.items.length})`);
  for (const [name, row, why] of bad) {
    const id = typeof row === 'object' ? row.id : null;
    const hit = res.skipped.find((s) => (name === 'not-object' ? /mission #/.test(s.id) : s.id === id) && why.test(s.reason));
    check(!!hit, `bad row "${name}" skipped: ${hit ? hit.reason : '(not skipped)'}`);
  }
  for (const broken of [null, {}, { missions: 'x' }, { missions: [null] }]) {
    let ok = true;
    try { validateMissions(broken, opts); } catch { ok = false; }
    check(ok, `broken file ${JSON.stringify(broken)} does not throw`);
  }
  // no real mission start / spot within minJunctions of a mosque
  const near = (c, r) => mosques.some((m) => Math.hypot(m.landmark.block[0] + 0.5 - c, m.landmark.block[1] + 0.5 - r) < S.guard.minJunctions);
  check(real.items.every((m) => !near(m.giver.col, m.giver.row) && m.steps.every((s) => s.col == null || !near(s.col, s.row))), 'no test-mission spot near a mosque');

  // 3. a fake world: places at junction * 100 m; a fake game for rewards
  const pos = (id) => { const p = places.find((x) => x.id === id); return { x: p.col * 100, z: p.row * 100 }; };
  const events = [];
  let cash = 0;
  const game = {
    save: { data: { lessons: {}, classes: {}, owned: { outfits: [] }, missions: null } },
    economy: { addCash: (n) => { cash += n; } },
    events: { emit: (n, p) => events.push([n, p]) },
  };
  P.missionSave(game.save.data);
  const mkRunner = () => new MissionRunner({ settings: S, emit: (n, p) => events.push([n, p]), resolve: (s) => (s.place ? pos(s.place) : s.at ? { x: s.at[0] * 100, z: s.at[1] * 100 } : null) });
  const st = (o = {}) => ({ x: 0, z: 0, onFoot: true, inVehicle: false, driver: false, vehicleType: null, speed: 0, stars: 0, ...o });
  /** Tick until something happens (a step change, done or fail) or `seconds` pass. */
  const run = (r, state, seconds, dt = 0.1) => {
    for (let tt = 0; tt < seconds; tt += dt) { const x = r.tick(dt, state); if (x) return x; }
    return null;
  };

  const delivery = real.items.find((m) => m.id === 'side.delivery.nilkhet1');
  const escape = real.items.find((m) => m.id === 'side.escape.karwan1');

  // unlock rules
  check(P.missionStatus(delivery, game.save.data, S).state === 'locked', 'delivery is locked with 0 lessons passed');
  game.save.data.lessons = { a: { best: 1 } };
  check(P.lessonsPassed(game.save.data, S) === 0, `a lesson with 1 right answer is not passed (passMinCorrect ${S.passMinCorrect})`);
  game.save.data.lessons = { a: { best: 3 } };
  check(P.missionStatus(delivery, game.save.data, S).state === 'open', 'delivery opens after 1 lesson passed');
  const esc0 = P.missionStatus(escape, game.save.data, S);
  check(esc0.state === 'locked' && esc0.need === 1, 'escape still needs 1 more lesson');
  game.save.data.classes = { rounds: S.quizRoundsPerLesson };
  check(P.missionStatus(escape, game.save.data, S).state === 'open', `escape opens after ${S.quizRoundsPerLesson} Quiz Class rounds`);

  // 4. delivery → success
  const nil = pos('nilkhet');
  const farm = pos('farmgate');
  const car = { onFoot: false, inVehicle: true, driver: true, vehicleType: 'sedan' };
  let r = mkRunner();
  r.start(delivery);
  check(r.objective(st())?.key === 'mission.obj.pickup', 'delivery starts with the pickup objective');
  check(r.tick(0.1, st({ x: nil.x + 50, z: nil.z })) === null, 'not at Nilkhet: nothing happens');
  let x = run(r, st({ x: nil.x, z: nil.z }), 3);
  check(x?.type === 'step' && r.active.index === 1 && r.active.carried.has('books'), 'pickup after standing in the ring → carrying books');
  x = run(r, st({ x: nil.x, z: nil.z, ...car }), 1);
  check(x?.type === 'step' && r.step.type === 'driveTo', 'getting in a car → drive to Farmgate');
  check(Math.round(r.timeLeft()) === 150, `driveTo clock shows ${Math.round(r.timeLeft())} s`);
  x = run(r, st({ x: farm.x, z: farm.z, ...car }), 1);
  check(x?.type === 'step' && r.step.type === 'dropoff', 'reaching Farmgate in the car → drop off');
  check(run(r, st({ x: farm.x, z: farm.z, ...car }), 3) === null, 'dropoff needs him on foot (onFoot: true)');
  // save / load in the middle of the mission: snapshot now, restore in a new runner
  const snap = JSON.parse(JSON.stringify(r.snapshot()));
  check(snap.index === 3 && snap.carried.includes('books'), 'mid-mission snapshot: step 4, carrying books');
  const r2 = mkRunner();
  r2.start(delivery, { from: { ...snap, resumed: true } });
  check(r2.active.index === 3 && r2.active.carried.has('books') && r2.active.runId === snap.runId, 'restored runner: same step, items and run id');
  x = run(r2, st({ x: farm.x, z: farm.z }), 3);
  check(x?.type === 'done', 'restored delivery played to MISSION PASSED');
  let paid = P.payReward(game, delivery, x.runId, S);
  check(paid.cash === 120 && cash === 120 && paid.first && paid.items.length === 1 && game.save.data.missions.titles.includes('book-courier'), `first pass pays ৳${paid.cash} + title`);
  const again = P.payReward(game, delivery, x.runId, S);
  check(!again.paid && cash === 120, 'the same run is never paid twice');
  check(P.missionStatus(delivery, game.save.data, S).state === 'cooldown', 'delivery on cooldown after passing');
  check(game.save.data.missions.done[delivery.id] === 1 && game.save.data.missions.active === null, 'done count 1, no active mission');

  // 5. delivery → fail on time → retry from the checkpoint
  r = mkRunner();
  r.start(delivery);
  run(r, st({ x: nil.x, z: nil.z }), 3);
  run(r, st({ x: nil.x, z: nil.z, ...car }), 1);
  x = run(r, st({ x: nil.x, z: nil.z, ...car }), 160, 0.5);
  check(x?.type === 'fail' && x.reason === 'time', 'driving too slowly → MISSION FAILED (time)');
  check(!r.running && r.failed?.checkpoint === 0, 'retry point = the pickup (step 1)');
  check(r.retry() && r.active.index === 0 && r.active.carried.size === 0, 'Try again → back at the pickup with no books');
  // repeat pass pays less, items not again
  game.save.data.missions.lastAt[delivery.id] = 0;
  run(r, st({ x: nil.x, z: nil.z }), 3);
  run(r, st({ x: nil.x, z: nil.z, ...car }), 1);
  run(r, st({ x: farm.x, z: farm.z, ...car }), 1);
  x = run(r, st({ x: farm.x, z: farm.z }), 3);
  paid = P.payReward(game, delivery, x?.runId, S);
  check(x?.type === 'done' && paid.cash === 60 && paid.items.length === 0 && cash === 180, `repeat pass pays ৳${paid.cash} (repeatCash), no item again`);

  // 6. escape → success (police stars come and go)
  const kb = pos('karwan-bazar');
  const hj = pos('hatirjheel');
  r = mkRunner();
  events.length = 0;
  r.start(escape);
  x = run(r, st({ x: kb.x, z: kb.z, ...car }), 1);
  check(x?.type === 'step' && r.step.type === 'loseWanted', 'in a car → lose the police');
  check(events.some(([n, p]) => n === 'wanted:set' && p.stars === 2), 'loseWanted sends wanted:set 2 stars');
  check(run(r, st({ ...car, stars: 2 }), 5) === null, 'still 2 stars → step goes on');
  check(r.objective(st({ ...car, stars: 2 }))?.key === 'mission.obj.loseWanted', 'objective says lose the police');
  x = run(r, st({ ...car, stars: 0 }), 1);
  check(x?.type === 'step' && r.step.type === 'driveTo', 'stars gone → drive to Hatirjheel');
  run(r, st({ x: hj.x, z: hj.z, ...car }), 1);
  check(run(r, st({ x: hj.x + 40, z: hj.z }), 4) === null, 'lying low outside the ring does not count');
  x = run(r, st({ x: hj.x, z: hj.z }), 4);
  check(x?.type === 'done', 'lie low 3 s at Hatirjheel → MISSION PASSED');
  events.length = 0;
  paid = P.payReward(game, escape, x.runId, S);
  check(paid.cash === 150 && events.filter(([n]) => n === 'vehicle:grant').length === 1, 'escape pays ৳150 + the golden car once');
  game.save.data.missions.lastAt[escape.id] = 0;
  P.payReward(game, escape, 'another-run', S);
  check(events.filter(([n]) => n === 'vehicle:grant').length === 1, 'the golden car is never given twice');

  // 7. escape → busted → retry at the loseWanted checkpoint (police come again)
  r = mkRunner();
  r.start(escape);
  run(r, st(car), 1);
  run(r, st({ ...car, stars: 2 }), 1);
  x = r.fail('busted');
  check(x?.reason === 'busted' && r.failed.checkpoint === 1, 'busted → failed, checkpoint = lose the police');
  events.length = 0;
  r.retry(st({ ...car, stars: 0 })); // busted cleared the stars
  check(r.step.type === 'loseWanted' && events.some(([n]) => n === 'wanted:set'), 'Try again → police come again');
  // enterVehicle time limit
  r = mkRunner();
  r.start(escape);
  x = run(r, st(), 61, 0.5);
  check(x?.type === 'fail' && x.reason === 'time', 'no car within 60 s → failed (time)');

  // 8. save migration v8 → v9 (old progress kept)
  const { save, SAVE_VERSION } = await imp('src/core/save.js');
  check(SAVE_VERSION === 9, `save version ${SAVE_VERSION}`);
  store.set('test.save', JSON.stringify({ version: 8, cash: 777, city: 'breaking', lessons: { x: { best: 3 } }, owned: { vehicles: [{ type: 'sedan' }] }, settings: {} }));
  const d = save.load({ saveKey: 'test.save' }, { startCash: 500 });
  check(d.version === 9 && d.cash === 777 && d.lessons.x.best === 3 && d.owned.vehicles.length === 1, 'v8 save → v9, cash / lessons / cars kept');
  check(d.missions && d.missions.active === null && Array.isArray(d.missions.items) && d.missions.story.chapter === 0, 'v9 save has empty mission progress');
  store.set('test.save', JSON.stringify({ version: 0, cash: 42 }));
  check(save.load({ saveKey: 'test.save' }, { startCash: 500 }).missions?.done != null, 'a very old v0 save also gets mission progress');

  // 9. Bangla text
  const strings = readJson('data/strings.json');
  const keys = Object.keys(strings.strings).filter((k) => k.startsWith('mission.'));
  check(keys.length >= 35 && keys.every((k) => strings.strings[k].en && strings.strings[k].bn), `${keys.length} mission strings, each with en + bn`);
  check(keys.filter((k) => !/cash|rewardItem/.test(k)).every((k) => BN.test(strings.strings[k].bn)), 'every Bangla mission string is in Bangla script');
  check(real.items.every((m) => BN.test(m.title.bn) && BN.test(m.brief.bn) && m.steps.every((s) => !s.text || BN.test(s.text.bn))), 'mission titles, briefings and step texts have Bangla');
  initI18n({ stringsCfg: strings, uiCfg: readJson('data/ui.json'), economyCfg: readJson('data/economy.json'), savedLanguage: 'bn' });
  check(clock(125) === '২:০৫', `timer in Bangla digits: ${clock(125)}`);
  check(BN.test(t('mission.result.passed')) && BN.test(t('mission.obj.driveTo', { place: 'ফার্মগেট' })), `result text: ${t('mission.result.passed')} · ${t('mission.obj.driveTo', { place: 'ফার্মগেট' })}`);
}

// ------------------------------------------------------------------ PART B (browser)
async function browser() {
  console.log('\n== B. missions in the game (headless browser) ==');
  if (!threeDir) { console.log('SKIP part B: no --three <dir> given (needs a local three@0.170.0)'); return; }
  const { chromium } = require('playwright');
  fs.mkdirSync(outDir, { recursive: true });
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
  const SUB = '/shoumik--breaking--city';
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (!p.startsWith(SUB)) { res.writeHead(404); res.end(); return; }
    p = p.slice(SUB.length) || '/';
    if (p.endsWith('/')) p += 'index.html';
    fs.readFile(path.join(ROOT, p), (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  await new Promise((ok) => server.listen(0, ok));
  const browserApp = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browserApp.newPage({ viewport: { width: 915, height: 412 } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
    const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
    return fs.existsSync(file) ? route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) }) : route.fulfill({ status: 404 });
  });
  const url = `http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=17`;
  const boot = async () => { await page.goto(url); await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 }); await page.waitForTimeout(800); };
  const shot = (name) => page.screenshot({ path: path.join(outDir, `missions-${name}.png`) });
  const wait = (ms) => page.waitForTimeout(ms);
  const ev = (n, p = {}) => page.evaluate(([a, b]) => window.BC.events.emit(a, b), [n, p]);
  // Run fn(missionsFeature, arg) in the page.
  const M = (fn, a) => page.evaluate(([f, x]) => new Function('m', 'x', `return (${f})(m, x)`)(window.BC.features.get('missions'), x), [fn.toString(), a]);
  const until = (fn, a, ms = 15000) => page.waitForFunction(([f, x]) => new Function('m', 'x', `return (${f})(m, x)`)(window.BC.features.get('missions'), x), [fn.toString(), a], { timeout: ms }).then(() => true, () => false);
  const shown = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden; }, sel);
  const textOf = (sel) => page.evaluate((s) => document.querySelector(s)?.textContent || '', sel);
  const giverAt = (id) => M((m, x) => { const g = m.givers.list.find((v) => v.mission.id === x); return { x: g.x, z: g.z }; }, id);
  const targetAt = () => M((m) => m.runner.active?.target);
  const teleport = async (p, dx = 0) => { await ev('player:teleport', { x: p.x + dx, z: p.z, heading: 0 }); await wait(500); };
  const outcome = () => page.evaluate(() => document.querySelector('#mission-result')?.dataset.outcome);

  try {
    await page.addInitScript(() => { if (!sessionStorage.getItem('kept')) { localStorage.clear(); sessionStorage.setItem('kept', '1'); } });
    await boot();
    if (only === 'cutscene') { // part B3 alone (quick re-runs while working on cutscenes)
      await require('./missions-check/browser-m3.js')({ page, check, shot, wait, ev, M, until, shown, textOf, giverAt, targetAt, teleport, outcome, boot });
      check(problems.length === 0, `no console errors (${problems.length})${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
      return;
    }
    await page.evaluate(() => { window.__toasts = []; window.BC.events.on('toast:show', (e) => window.__toasts.push(e.key)); });
    check(await M((m) => !!m && m.missions.length >= 12 && m.givers.list.length === m.missions.length), `missions feature on: ${await M((m) => m.missions.length)} missions, one start ring each`);

    // locked start ring → "study first"
    const nil = await giverAt('side.delivery.nilkhet1');
    await teleport(nil, 1);
    check(await shown('.mission-brief') && (await page.evaluate(() => document.querySelector('.mission-brief').dataset.state)) === 'locked', 'locked start ring shows "study first"');
    check(BN_DIGIT.test(await textOf('.mission-lock')), `locked text uses Bangla digits: ${await textOf('.mission-lock')}`);
    await shot('start-marker-locked');

    // pass two lessons → unlocked (toast) → open card
    await page.evaluate(() => { window.BC.save.data.lessons = { a: { best: 3 }, b: { best: 3 } }; window.BC.events.emit('lesson:completed', { id: 'b', correct: 3, total: 3, earned: 0 }); });
    await wait(400);
    check(await page.evaluate(() => window.__toasts.includes('mission.unlocked')), 'unlock toast sent (queued behind other toasts)');
    await teleport({ x: nil.x + 30, z: nil.z });
    await teleport(nil, 1);
    check((await page.evaluate(() => document.querySelector('.mission-brief').dataset.state)) === 'open', 'open start card after studying');
    await shot('start-marker');

    // start → objective line (Bangla)
    await page.click('.mission-brief [data-act="start"]');
    await wait(300);
    check(await shown('.mission-bar') && BN.test(await textOf('.mission-obj')), `objective line: ${await textOf('.mission-obj')}`);
    check(!(await shown('.mission-brief')) && (await M((m) => m.givers.list.every((g) => !g.ring.group.visible))), 'start rings hidden while a mission runs');
    await shot('objective');
    // pickup
    await teleport(await targetAt());
    check(await until((m) => m.runner.active?.index === 1, null, 8000), 'pickup done → carrying books');
    // into a car right here
    const here = await page.evaluate(() => ({ x: window.BC.player.position.x, z: window.BC.player.position.z }));
    await ev('vehicle:arrive', { type: 'sedan', x: here.x, z: here.z + 3, heading: 0 });
    check(await until((m) => m.runner.step?.type === 'driveTo', null, 8000), 'in a car → drive to Farmgate');
    await wait(400);
    check(await shown('.mission-timer') && BN_DIGIT.test(await textOf('.mission-timer')), `timer in Bangla digits: ${await textOf('.mission-timer')}`);
    await shot('timer');
    await ev('map:open');
    await wait(600);
    await shot('map');
    await page.keyboard.press('Escape');
    await wait(300);
    // drive (move the car) to Farmgate
    const tgt = await targetAt();
    await page.evaluate((p) => { const v = window.BC.player.vehicle; v.x = p.x; v.z = p.z; v.speed = 0; }, tgt);
    check(await until((m) => m.runner.step?.type === 'dropoff', null, 8000), 'reached Farmgate in the car');
    await ev('vehicle:forceExit');
    await wait(1200);
    const cash0 = await page.evaluate(() => window.BC.save.data.cash);
    await teleport(await targetAt());
    check(await until((m) => !m.runner.running, null, 10000), 'books handed over → mission over');
    await page.waitForSelector('#mission-result:not([hidden])', { timeout: 8000 }).catch(() => {});
    check(await shown('#mission-result') && (await outcome()) === 'passed', 'MISSION PASSED screen');
    check(/৳১২০/.test(await textOf('#mission-result')), `result shows ৳১২০: ${await textOf('#mission-result .mission-cash')}`);
    check((await page.evaluate(() => window.BC.save.data.cash)) - cash0 === 120, 'cash +120 once');
    await shot('result-passed');
    await page.click('#mission-result [data-act="close"]');
    await wait(300);

    // escape: police, fail on time, Try again, quit
    const kb = await giverAt('side.escape.karwan1');
    await teleport(kb, 1);
    check(await M((m) => m.start('side.escape.karwan1')), 'escape mission started');
    await ev('vehicle:arrive', { type: 'sedan', x: kb.x, z: kb.z + 4, heading: 0 });
    check(await until((m) => m.runner.step?.type === 'loseWanted', null, 8000), 'in a car → lose the police');
    check(await until((m) => m.state().stars >= 2, null, 8000), 'police stars came (2)');
    await shot('lose-police');
    await M((m) => { m.runner.active.stepLeft = 0.2; });
    await page.waitForSelector('#mission-result:not([hidden])', { timeout: 8000 }).catch(() => {});
    check((await outcome()) === 'failed' && BN.test(await textOf('.mission-reason')), `MISSION FAILED (time): ${await textOf('.mission-reason')}`);
    await shot('result-failed');
    await page.click('#mission-result [data-act="retry"]');
    check(await until((m) => m.runner.running && m.runner.step?.type === 'loseWanted', null, 5000), 'Try again → back at "lose the police"');
    await page.click('.mission-quit');
    await page.waitForSelector('#mission-result:not([hidden])', { timeout: 8000 }).catch(() => {});
    check(/ছেড়ে/.test(await textOf('.mission-reason')), 'quit → failed screen says you left');
    await page.click('#mission-result [data-act="close"]');
    await ev('wanted:clear');
    await ev('vehicle:forceExit');
    await wait(800);

    // save + reload in the middle of a mission → resumes
    await page.evaluate(() => { window.BC.save.data.missions.lastAt = {}; });
    check(await M((m) => m.start('side.delivery.nilkhet1')), 'delivery started again');
    await teleport(await targetAt());
    await until((m) => m.runner.active?.index === 1, null, 8000);
    await page.evaluate(() => window.BC.save.flush());
    await boot();
    check(await until((m) => m.runner.running && m.runner.active.index === 1 && m.runner.active.carried.has('books'), null, 10000), 'after a reload the mission goes on (step 2, books carried)');
    check(await shown('.mission-bar'), 'objective line back after the reload');
    await shot('resumed');
    // M2 (part B2): quit the resumed delivery, then race, chase, photo, area warning, takedown.
    await page.click('.mission-quit');
    await page.waitForSelector('#mission-result:not([hidden])', { timeout: 8000 }).catch(() => {});
    await page.click('#mission-result [data-act="close"]').catch(() => {});
    await require('./missions-check/browser-m2.js')({ page, check, shot, wait, ev, M, until, shown, textOf, giverAt, targetAt, teleport, outcome });
    await require('./missions-check/browser-m3.js')({ page, check, shot, wait, ev, M, until, shown, textOf, giverAt, targetAt, teleport, outcome, boot });
    check(problems.length === 0, `no console errors (${problems.length})${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
  } catch (err) {
    check(false, `browser part crashed: ${err.stack || err}`);
  } finally {
    await browserApp.close();
    server.close();
  }
}

/** Parts A2 (glue.mjs: installs a module hook that maps 'three' to a stub) and A3 (m2.mjs) in child processes. */
function child(file, title) {
  console.log(`\n== ${title} ==`);
  const { spawnSync } = require('child_process');
  const r = spawnSync(process.execPath, ['--no-warnings', path.join(__dirname, 'missions-check', file)], { encoding: 'utf8' });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  for (const line of out.split('\n')) if (/^(ok  |FAIL)/.test(line)) { console.log(line); if (line.startsWith('FAIL')) failures++; }
  check(r.status === 0, `${file} finished (exit ${r.status})${r.status ? ': ' + out.split('\n').filter((l) => !/^(ok  |FAIL)/.test(l)).slice(-6).join(' | ') : ''}`);
}

(async () => {
  if (!only || only === 'unit') await unit().catch((e) => check(false, `unit part crashed: ${e.stack}`));
  if (!only || only === 'unit') child('glue.mjs', 'A2. missions feature glue in Node (stub three.js, fake DOM)');
  if (!only || only === 'unit') child('m2.mjs', 'A3. M2: templates, new step types, every side job, fail rules (Node)');
  if (!only || only === 'unit') child('m3.mjs', 'A4. M3: cutscenes + dialogue — validation, guard, camera maths, runner (Node)');
  if (!only || only === 'game' || only === 'cutscene') await browser();
  console.log(failures ? `\n${failures} check(s) FAILED` : '\nall mission checks passed');
  process.exit(failures ? 1 : 0);
})();
