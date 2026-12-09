// tools/missions-check part A2: the missions FEATURE (src/features/missions/index.js + giver,
// markers, places, ui) running in Node with a stub three.js (stub-three.mjs) and a tiny fake DOM.
// It checks the glue between the runner and the game: start rings, locked / open card, unlock
// toast, map pins + GPS, objective line + Bangla timer, the result screen, rewards, busted → fail
// → Try again, quit, save + reload mid-mission. Pictures are checked by part B (browser) only.
// Run by tools/missions-check.js; prints "ok  " / "FAIL" lines like it.

import { register } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./hooks.mjs', import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
let failures = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const BN_DIGIT = /[০-৯]/;

// ---- a tiny fake DOM: enough for ui.js / overlay.js
function el(tag = 'div') {
  const e = {
    tagName: tag, children: [], hidden: false, dataset: {}, className: '', textContent: '', title: '', id: '', attrs: {}, listeners: {}, _html: '', _q: new Map(), parentNode: null,
    classList: { s: new Set(), toggle(c, on) { if (on) this.s.add(c); else this.s.delete(c); }, contains(c) { return this.s.has(c); } },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((x) => x !== this); this.parentNode = null; },
    addEventListener(n, f) { (this.listeners[n] ||= []).push(f); },
    setAttribute(k, v) { this.attrs[k] = v; },
    querySelector(sel) { if (!this._q.has(sel)) this._q.set(sel, el('span')); return this._q.get(sel); },
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; this._q.clear(); },
    /** Simulate a tap on a [data-act] button inside. */
    tap(act) { for (const f of this.listeners.click || []) f({ target: { closest: () => ({ dataset: { act } }) } }); },
  };
  return e;
}
globalThis.location = { search: '' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.document = { createElement: el, documentElement: { style: { setProperty() {} }, lang: 'bn' }, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, exitPointerLock() {} };

const { events } = await imp('src/core/events.js');
const { initI18n } = await imp('src/ui/i18n.js');
const { validatePlaces } = await imp('src/content/validators.js');
const { Scene } = await import('./stub-three.mjs');
initI18n({ stringsCfg: readJson('data/strings.json'), uiCfg: readJson('data/ui.json'), economyCfg: readJson('data/economy.json'), savedLanguage: 'bn' });

const places = validatePlaces(readJson('data/places.json')).items;
const seen = [];
for (const n of ['map:blips', 'route:set', 'route:clear', 'toast:show', 'wanted:set', 'mission:started', 'mission:passed', 'mission:failed', 'mission:unlocked', 'vehicle:grant', 'earn:landing']) events.on(n, (p) => seen.push([n, p]));
const last = (n, f = () => true) => [...seen].reverse().find(([x, p]) => x === n && f(p))?.[1];

function makeGame(data) {
  const before = [];
  const types = new Map();
  const loaded = new Map();
  return {
    cityId: 'breaking',
    events,
    ui: el('div'),
    scene: new Scene(),
    pauses: new Set(),
    get paused() { return this.pauses.size > 0; },
    setPaused(r, on) { if (on) this.pauses.add(r); else this.pauses.delete(r); },
    config: { get: (n) => (n === 'vehicles' ? readJson('data/vehicles.json') : {}) },
    content: {
      registerType: (n, d) => types.set(n, d),
      async load(n) { const d = types.get(n); const r = d.validate(readJson(d.localPath)); loaded.set(n, r); return r; },
      get: (n) => (n === 'places' ? places : loaded.get(n)?.items || []),
      getDefaults: (n) => loaded.get(n)?.defaults || {},
    },
    save: { data, onBeforeSave: (f) => before.push(f), flush() { for (const f of before) f(this.data); return true; } },
    economy: { addCash(n) { data.cash += n; } },
    world: {
      layout: { W: 14, P: 110, jx: (c) => c * 110 + 7, jz: (r) => r * 110 + 7, crossingCentre(c, r) { return { x: this.jx(c), z: this.jz(r) }; }, pieceAt: () => ({ kind: 3 }) },
      heightAt: () => 0,
      collision: { isBlocked: () => false },
    },
    player: { position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, mode: 'onFoot', vehicle: null },
  };
}
const freshSave = () => ({ cash: 500, lessons: {}, classes: {}, owned: { outfits: [], vehicles: [] }, missions: null });

const F = (await imp('src/features/missions/index.js')).default;
let game = makeGame(freshSave());
await F.init(game);
const frames = (sec, dt = 0.1) => { for (let t = 0; t < sec; t += dt) if (!game.paused) F.update(dt); };
const at = (p, dx = 0) => { game.player.position.x = p.x + dx; game.player.position.z = p.z; };
const brief = () => game.ui.children.find((c) => c.className === 'mission-brief');
const bar = () => game.ui.children.find((c) => c.className === 'mission-bar');
const result = () => game.ui.children.find((c) => c.id === 'mission-result');
const obj = () => bar().querySelector('.mission-obj').textContent;

events.emit('game:ready', {});
const N = F.missions.length;
const opensAt2 = F.missions.filter((m) => m.unlock.lessonsPassed <= 2).length;
let pins = last('map:blips', (p) => p.id === 'missions');
check(pins?.points.length === N && pins.points.every((p) => p.icon === '🔒'), `${N} start pins on the map, all locked before studying`);
const nil = F.givers.list.find((g) => g.mission.id === 'side.delivery.nilkhet1');
check(nil && nil.ring && nil.ring.group.parent === game.scene, 'Nilkhet start ring is in the scene');

// locked card
at(nil, 1);
frames(0.2);
check(!brief().hidden && brief().dataset.state === 'locked' && /১/.test(brief().innerHTML), 'locked card in Bangla with Bangla digits');
brief().tap('study');
check(!!last('earn:landing'), '"Go to class" opens the class landing page');
check(brief().hidden, 'card closed after "Go to class"');

// study → unlocked
game.save.data.lessons = { a: { best: 3 }, b: { best: 3 } };
events.emit('lesson:completed', { id: 'b' });
check(seen.filter(([n]) => n === 'mission:unlocked').length === opensAt2, `2 lessons passed → ${opensAt2} missions announced as unlocked`);
check(!!last('toast:show', (p) => p.key === 'mission.unlocked'), 'unlock toast sent');
pins = last('map:blips', (p) => p.id === 'missions');
check(pins.points.filter((p) => p.icon === '❗').length === opensAt2 && pins.points.filter((p) => p.icon === '🔒').length === N - opensAt2, 'opened pins turn into ❗, the rest stay 🔒');
at(nil, 60); frames(0.2); at(nil, 1); frames(0.2);
check(!brief().hidden && brief().dataset.state === 'open' && /শুরু/.test(brief().innerHTML), 'open card with the Start button');
brief().tap('start');
check(F.runner.running && !!last('mission:started'), 'Start → mission running');
check(brief().hidden && last('map:blips', (p) => p.id === 'missions').points.length === 0, 'card + start pins hidden during the mission');
frames(0.1);
check(!bar().hidden && /তুলে নাও/.test(obj()), `objective: ${obj()}`);
check(last('map:blips', (p) => p.id === 'missionTarget')?.points.length === 1 && !!last('route:set'), 'target pin + GPS line');

// pickup → car → driveTo
at(F.runner.active.target); frames(2.5);
check(F.runner.active.index === 1, 'pickup done');
events.emit('vehicle:entered', { type: 'sedan', passenger: false });
game.player.mode = 'vehicle';
game.player.vehicle = { x: game.player.position.x, z: game.player.position.z, speed: 0, type: 'sedan' };
frames(0.3);
check(F.runner.step.type === 'driveTo', 'in a car → driveTo');
const timer = bar().querySelector('.mission-timer');
check(!timer.hidden && BN_DIGIT.test(timer.textContent), `timer: ${timer.textContent}`);
game.save.flush();
check(game.save.data.missions.active?.index === 2 && game.save.data.missions.active.carried.includes('books'), 'the save holds the running mission');
const midSave = JSON.parse(JSON.stringify(game.save.data));

// drive there, step out, hand over
Object.assign(game.player.vehicle, F.runner.active.target);
frames(0.3);
check(F.runner.step.type === 'dropoff', 'reached Farmgate');
events.emit('vehicle:exited', {});
game.player.mode = 'onFoot'; game.player.vehicle = null;
at(F.runner.active.target);
const cash0 = game.save.data.cash;
frames(2.5);
check(!F.runner.running && game.save.data.cash - cash0 === 120, 'delivery passed, +৳120');
frames(1);
check(result() && !result().hidden && result().dataset.outcome === 'passed' && /৳১২০/.test(result().children[0].innerHTML), 'MISSION PASSED screen with ৳১২০');
check(game.paused, 'the result screen pauses the game');
result().children[0].tap('close');
check(!game.paused && result().hidden, 'OK closes it');
check(last('map:blips', (p) => p.id === 'missions').points.length === N, 'start pins back after the mission');
frames(2);
check(game.save.data.cash - cash0 === 120 && game.save.data.missions.done['side.delivery.nilkhet1'] === 1, 'paid once only');

// escape: busted → failed → Try again
seen.length = 0;
check(F.start('side.escape.karwan1'), 'escape started (tool start)');
events.emit('vehicle:entered', { type: 'sedan', passenger: false });
game.player.mode = 'vehicle';
game.player.vehicle = { x: 0, z: 0, speed: 0, type: 'sedan' };
frames(0.3);
check(F.runner.step.type === 'loseWanted' && last('wanted:set')?.stars === 2, 'lose the police: 2 stars asked for');
events.emit('wanted:changed', { stars: 2 });
frames(0.5);
check(/পুলিশ/.test(obj()) && /২/.test(obj()), `objective: ${obj()}`);
events.emit('player:busted', { stars: 2 });
events.emit('wanted:changed', { stars: 0 });
check(!F.runner.running && last('mission:failed')?.reason === 'busted', 'busted → mission failed');
game.pauses.add('jail'); frames(1);
check(result().hidden || result().dataset.outcome !== 'failed', 'result waits while the jail screen is open');
game.pauses.delete('jail'); frames(1);
check(!result().hidden && result().dataset.outcome === 'failed' && /পুলিশ/.test(result().children[0].innerHTML), 'MISSION FAILED (busted) screen in Bangla');
seen.length = 0;
result().children[0].tap('retry');
check(F.runner.running && F.runner.step.type === 'loseWanted' && last('wanted:set')?.stars === 2 && !game.paused, 'Try again → lose the police, police back');
for (const f of bar().querySelector('.mission-quit').listeners.click || []) f();
frames(1);
check(!F.runner.running && last('mission:failed')?.reason === 'quit' && !result().hidden, 'quit button → failed screen');
result().children[0].tap('close');

// reload in the middle of the delivery
F.dispose();
seen.length = 0;
game = makeGame(midSave);
game.player.mode = 'vehicle';
await F.init(game);
events.emit('game:ready', {});
check(F.runner.running && F.runner.active.index === 2 && F.runner.active.carried.has('books'), 'after a reload: same mission, same step, books carried');
check(!!last('toast:show', (p) => p.key === 'mission.resumed'), '"mission continues" toast');
check(Math.abs(F.runner.timeLeft() - midSave.missions.active.stepLeft) < 0.01, 'the clock keeps the time that was left');
let threw = false;
try { F.dispose(); } catch { threw = true; }
check(!threw && game.scene.children.length === 0, 'dispose removes every ring');

console.log(`A2 done: ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
