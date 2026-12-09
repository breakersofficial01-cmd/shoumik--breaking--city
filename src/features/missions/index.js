// Feature: missions (Roadmap 4 M1 — mission core). OPTIONAL missions on top of free-roam
// (CLAUDE.md → Missions): gold start rings in the city, a briefing card, an objective line with a
// timer, step targets with a pink ring + map pin + GPS line, a PASSED / FAILED screen with
// Try again, small Taka + one-time items as rewards, unlocks by lessons passed.
//
// Files:  runner.js (runs the steps)  steps/<type>.js (one per step type)  giver.js (start rings +
//         pins)  markers.js (ring meshes)  places.js (place → world spot)  progress.js (unlocks,
//         rewards, save)  ui.js (bar, card, result).  Data: data/missions.json (Content Service,
//         validator src/content/missionValidator.js), text data/strings.json → mission.*.
//
// Talks to other features ONLY through events:
//   listens  vehicle:entered / vehicle:exited, controls:mode, wanted:changed, player:died,
//            player:busted, lesson:completed, class:finished, language:changed, game:ready,
//            input:action (E = start in a start ring)
//   sends    mission:started { id }  mission:step { id, index, type }  mission:passed { id, cash, items }
//            mission:failed { id, reason }  mission:unlocked { id }
//            map:blips { id: 'missions' | 'missionTarget' }  route:set / route:clear
//            toast:show  wanted:set (loseWanted startStars)  vehicle:grant / outfit:owned /
//            weapon:owned (reward items)  earn:landing (the "go to class" button)
// Only Breaking City has missions for now (M1–M6): the validator keeps the rows whose `city` is
// the running city, and City 2 / City 3 switch the feature off in their features patch.
//
// Debug (?debug=1): BC.features.get('missions') → .runner, .givers, .start(id), .state()

import { log } from '../../core/debug.js';
import { pickName, t } from '../../ui/i18n.js';
import { validateMissions } from '../../content/missionValidator.js';
import { STEPS, STEP_TYPES } from './steps/index.js';
import { MissionRunner } from './runner.js';
import { createGivers } from './giver.js';
import { makeRing } from './markers.js';
import { spotPosition } from './places.js';
import { missionSave, missionStatus, payReward } from './progress.js';
import { createMissionUI, num } from './ui.js';

let game = null;
let S = null;            // data/missions.json → settings
let missions = [];
let runner = null;
let givers = null;
let target = null;       // the pink ring of the current step
let ui = null;
let offs = [];
let time = 0;
let stars = 0;
let drive = { inVehicle: false, driver: false, type: null };
let inGiver = null;      // the giver whose card is open
let dismissed = null;    // giver id the player said "not now" to (until he leaves its ring)
let pending = null;      // a result screen waiting until nothing else pauses the game
let lastStep = -1;
let resumedNote = null;  // title of a mission resumed after a reload (toast once the HUD is up)

const placeName = (step) => {
  const p = step.place && game.content.get('places').find((x) => x.id === step.place);
  return p ? pickName(p.name) : '';
};
const vehicleNames = (step) => {
  const types = game.config.get('vehicles').types || {};
  return (step.vehicleTypes || []).map((id) => pickName(types[id]?.name) || id).join(' / ');
};
const statusOf = (m) => missionStatus(m, game.save.data, S);

/** What the runner needs to know about Shoumik this frame. */
function snapshot() {
  const pl = game.player;
  const v = pl?.vehicle;
  const pos = v && Number.isFinite(v.x) ? { x: v.x, z: v.z } : pl?.position || { x: 0, z: 0 };
  const onFoot = !drive.inVehicle && (pl?.mode ?? 'onFoot') === 'onFoot';
  const speed = v ? Math.abs(v.speed || 0) : Math.hypot(pl?.velocity?.x || 0, pl?.velocity?.z || 0);
  return { x: pos.x, z: pos.z, onFoot, inVehicle: !onFoot, driver: !onFoot && drive.driver, vehicleType: v?.type || drive.type, speed, stars };
}

/** Pink ring + map pin + GPS line on the current step's place (none for steps without one). */
function showTarget() {
  const a = runner.active;
  const step = runner.step;
  const kind = runner.stepType?.marker;
  const pos = a?.target;
  if (!a || kind !== 'target' || !pos) return showTargetOff();
  const scale = STEPS.get(step.type)?.driving ? S.markers.target.driveScale : (step.radius ? step.radius / (S.radius?.goto ?? 4.5) : 1);
  target.place(pos.x, game.world.heightAt(pos.x, pos.z), pos.z, Math.max(0.6, scale));
  target.parked = false;
  const label = step.place ? game.content.get('places').find((p) => p.id === step.place)?.name : a.mission.title;
  game.events.emit('map:blips', { id: 'missionTarget', points: [{ id: 'missionTarget', x: pos.x, z: pos.z, color: S.map.targetColor, icon: S.map.targetIcon, label, group: 'missions', big: true, pin: true, blink: true, routeable: true }] });
  game.events.emit('route:set', { x: pos.x, z: pos.z, label, icon: S.map.targetIcon });
}

function begin(mission, from = null) {
  ui.hideBrief();
  inGiver = null;
  runner.start(mission, { from });
  lastStep = -1;
  givers.setHidden(true);
  missionSave(game.save.data).active = runner.snapshot();
  game.save.flush();
}

/** Start a mission from its card / the E key / tools. Returns false when it is not open. */
function start(id) {
  const m = missions.find((x) => x.id === id);
  if (!m || runner.running || statusOf(m).state !== 'open') return false;
  begin(m);
  game.events.emit('mission:started', { id: m.id });
  game.events.emit('toast:show', { key: 'mission.started', vars: { title: pickName(m.title) } });
  return true;
}

function end() {
  givers.setHidden(false);
  givers.refresh();
  ui.hideBar();
  showTargetOff();
  missionSave(game.save.data).active = null;
}

function showTargetOff() {
  if (target) { target.hide(); target.parked = true; }
  game.events.emit('map:blips', { id: 'missionTarget', points: [] });
  game.events.emit('route:clear');
}

function onResult(res) {
  if (!res) return;
  if (res.type === 'step') {
    game.events.emit('mission:step', { id: runner.mission.id, index: res.index, type: runner.step.type });
    return;
  }
  const mission = res.mission;
  if (res.type === 'done') {
    const paid = payReward(game, mission, res.runId, S);
    end();
    game.save.flush();
    game.events.emit('mission:passed', { id: mission.id, cash: paid.cash, items: paid.items.map((it) => it.id) });
    pending = { mission, outcome: { passed: true, ...paid }, delay: S.resultDelaySec ?? 0.6 };
  } else if (res.type === 'fail') {
    end();
    game.save.flush();
    game.events.emit('mission:failed', { id: mission.id, reason: res.reason });
    pending = { mission, outcome: { passed: false, reason: res.reason }, delay: S.resultDelaySec ?? 0.6 };
  }
}

/** Missions that became open since last time → one toast each (study → new job). */
function announceUnlocks() {
  const M = missionSave(game.save.data);
  for (const m of missions) {
    if (M.unlockedSeen.includes(m.id) || statusOf(m).state === 'locked') continue;
    M.unlockedSeen.push(m.id);
    if ((M.done[m.id] || 0) > 0) continue;
    game.events.emit('mission:unlocked', { id: m.id });
    game.events.emit('toast:show', { key: 'mission.unlocked', vars: { title: pickName(m.title) }, seconds: 5 });
  }
}

const api = {
  id: 'missions',
  get runner() { return runner; },
  get givers() { return givers; },
  get missions() { return missions; },
  start,
  state: () => snapshot(),

  async init(g) {
    game = g;
    g.content.registerType('missions', {
      localPath: 'data/missions.json',
      validate: (raw) => validateMissions(raw, { places: g.content.get('places'), stepTypes: STEP_TYPES, cityId: g.cityId || 'breaking' }),
    });
    await g.content.load('missions');
    missions = g.content.get('missions');
    S = g.content.getDefaults('missions');
    missionSave(g.save.data);
    runner = new MissionRunner({
      settings: S,
      emit: (name, payload) => g.events.emit(name, payload),
      resolve: (step) => spotPosition(g.world, step, S),
      describe: { placeName, itemName: (step) => pickName(step.itemName), vehicleNames, num },
    });
    givers = createGivers(g, S, missions, statusOf);
    givers.refresh();
    target = makeRing(g.scene, S.markers.target);
    target.parked = true; // true = no step place to show (enterVehicle, loseWanted, between missions)
    ui = createMissionUI(g, {
      onStart: () => inGiver && start(inGiver.mission.id),
      onLater: () => { dismissed = inGiver?.mission.id || null; ui.hideBrief(); inGiver = null; },
      onStudy: () => { dismissed = inGiver?.mission.id || null; ui.hideBrief(); inGiver = null; g.events.emit('earn:landing', { mode: 'quiz' }); },
      onQuit: () => onResult(runner.fail('quit')),
      onRetry: () => {
        const f = runner.failed;
        if (!f || !runner.retry(snapshot())) return;
        lastStep = -1;
        givers.setHidden(true);
        missionSave(g.save.data).active = runner.snapshot();
        g.save.flush();
        g.events.emit('mission:started', { id: f.mission.id, retry: true });
        g.events.emit('toast:show', { key: 'mission.retrying' });
      },
      onCloseResult: () => runner.clearFailed(),
    });

    const refreshUnlocks = () => { givers.refresh(); announceUnlocks(); };
    offs = [
      g.events.on('vehicle:entered', ({ type, passenger }) => { drive = { inVehicle: true, driver: !passenger, type }; }),
      g.events.on('vehicle:exited', () => { drive = { inVehicle: false, driver: false, type: null }; }),
      // Boats, helicopters and planes only send controls:mode: they count as "in a vehicle" too.
      g.events.on('controls:mode', ({ mode }) => {
        if (mode === 'onFoot') drive = { inVehicle: false, driver: false, type: null };
        else if (!drive.inVehicle) drive = { inVehicle: true, driver: true, type: null };
      }),
      g.events.on('wanted:changed', ({ stars: n }) => { stars = n || 0; }),
      g.events.on('player:died', () => { if (runner.running && S.fail?.died !== false) onResult(runner.fail('died')); }),
      g.events.on('player:busted', () => { if (runner.running && S.fail?.busted !== false) onResult(runner.fail('busted')); }),
      g.events.on('lesson:completed', refreshUnlocks),
      g.events.on('class:finished', refreshUnlocks),
      g.events.on('language:changed', () => { if (inGiver) ui.showBrief(inGiver.mission, statusOf(inGiver.mission)); }),
      // The minimap starts after this feature: send the pins again once everything is up.
      g.events.on('game:ready', () => {
        givers.publish();
        if (runner.running) showTarget();
        if (resumedNote) g.events.emit('toast:show', { key: 'mission.resumed', vars: { title: resumedNote } });
        resumedNote = null;
        announceUnlocks();
      }),
      g.events.on('input:action', () => { if (inGiver && !runner.running && game.player?.mode === 'onFoot' && statusOf(inGiver.mission).state === 'open') start(inGiver.mission.id); }),
    ];
    g.save.onBeforeSave((data) => { missionSave(data).active = runner.snapshot(); });

    // A mission that was running when the game was closed goes on where it was.
    const saved = g.save.data.missions.active;
    const m = saved && missions.find((x) => x.id === saved.id);
    if (m) {
      begin(m, { ...saved, resumed: true });
      resumedNote = pickName(m.title);
    } else if (saved) {
      log.warn(`missions: saved mission "${saved.id}" no longer exists — dropped`);
      g.save.data.missions.active = null;
    }
  },

  update(dt) {
    if (!runner) return;
    time += dt;
    const st = snapshot();
    if (pending) {
      pending.delay -= dt;
      if (pending.delay <= 0 && !game.paused) {
        ui.showResult(pending.mission, pending.outcome);
        pending = null;
      }
    }
    if (runner.running) {
      onResult(runner.tick(dt, st));
      if (runner.running) {
        if (runner.active.index !== lastStep) { lastStep = runner.active.index; showTarget(); }
        ui.showBar(runner.mission, runner.objective(st), runner.timeLeft(), S.timerWarnSec ?? 10);
        if (!target.parked) target.animate(time, st.x, st.z);
      }
      return;
    }
    // Free-roam: the start rings.
    const here = givers.update(time, st.x, st.z);
    if (!here) dismissed = null; // "not now" lasts until he leaves that ring
    if (here?.mission.id !== inGiver?.mission.id) {
      inGiver = here && here.mission.id !== dismissed ? here : null;
      if (inGiver) ui.showBrief(inGiver.mission, statusOf(inGiver.mission));
      else ui.hideBrief();
    }
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    givers?.dispose();
    target?.dispose();
    ui?.dispose();
    game?.events.emit('map:blips', { id: 'missionTarget', points: [] });
    runner = null;
    givers = null;
    target = null;
    ui = null;
    pending = null;
  },
};

export default api;
