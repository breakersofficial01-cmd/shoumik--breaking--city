// Mission runner (Roadmap 4 M1): runs ONE mission's steps in order, keeps the timers, the
// carried items and the checkpoint, and says when a step is done, the mission is passed or
// it failed. It knows nothing about three.js, the DOM or the save: the feature (index.js)
// gives it a fresh `state` every frame and acts on what tick() returns. That keeps it small
// and lets tools/missions-check.js play whole missions in Node.
//
//   const r = new MissionRunner({ settings, emit, resolve, describe });
//   r.start(mission)                  begin at step 0 (or r.start(mission, { from: snapshot }) after a reload)
//   r.tick(dt, state)                 → null | { type: 'step', index } | { type: 'done' } | { type: 'fail', reason }
//   r.fail('died' | 'busted' | 'quit' | 'time')   stop now (index.js calls it on player:died etc.)
//   r.retry(state)                    start again from the last checkpoint step (after a fail)
//   r.snapshot()                      plain object for the save (save.data.missions.active)
//   r.objective(state)                { key, vars } or { text } for the objective line
//   r.timeLeft()                      seconds on the running clock, or null when none runs
//
// Checkpoints: step 0 always; any step with "checkpoint": true. A retry restarts at the last one
// reached, with the items that were carried when it was reached.

import { STEPS } from './steps/index.js';

export class MissionRunner {
  /**
   * @param {object} o
   * @param {object} o.settings  data/missions.json → settings
   * @param {(name:string, payload:object) => void} o.emit  game.events.emit
   * @param {(step:object) => ({x:number, z:number} | null)} o.resolve  world position of a step's place
   * @param {object} o.describe  { placeName(step), itemName(step), vehicleNames(step), num(n) }
   */
  constructor({ settings, emit, resolve, describe }) {
    this.settings = settings || {};
    this.emit = emit || (() => {});
    this.resolve = resolve || (() => null);
    this.describe = describe || {};
    this.active = null;   // the running mission (see start())
    this.failed = null;   // { mission, reason, checkpoint, carried } after a fail, for retry()
    this.lastState = null;
  }

  get running() { return !!this.active; }
  get mission() { return this.active?.mission || null; }
  get step() { return this.active ? this.active.mission.steps[this.active.index] : null; }
  get stepType() { return this.step ? STEPS.get(this.step.type) : null; }

  /**
   * Begin a mission. `from` = a saved snapshot (resume after a reload, `resumed: true`) or a
   * retry point { index, carried }: the step at `index` starts again from its beginning; a saved
   * clock keeps the time that was left.
   */
  start(mission, { from = null, runId = null } = {}) {
    const index = Math.min(Math.max(0, from?.index ?? 0), mission.steps.length - 1);
    this.failed = null;
    this.active = {
      mission,
      runId: runId || from?.runId || `${mission.id}:${Date.now().toString(36)}`,
      index,
      checkpoint: from?.checkpoint ?? index,
      checkpointCarried: from?.checkpointCarried || from?.carried || [],
      carried: new Set(from?.carried || []),
      missionLeft: from?.missionLeft ?? mission.timeLimit ?? null,
      stepLeft: null,
      stepTime: 0,
      holdTime: 0,
      waited: 0,
      sawStars: false,
      target: null,
      resumed: false,
    };
    this.beginStep(!!from?.resumed, from?.resumed ? from.stepLeft : null);
    return this.active;
  }

  /** Set up the current step (resumed = after a reload: no side effects like new stars). */
  beginStep(resumed = false, stepLeft = null) {
    const a = this.active;
    const step = this.step;
    a.stepTime = 0;
    a.holdTime = 0;
    a.waited = 0;
    a.sawStars = false;
    a.resumed = resumed;
    a.stepLeft = Number.isFinite(stepLeft) ? stepLeft : step.timeLimit ?? null;
    a.target = step.place || step.at ? this.resolve(step) : null;
    if (step.checkpoint || a.index === 0) {
      a.checkpoint = a.index;
      a.checkpointCarried = [...a.carried];
    }
    this.stepType.start?.(this.ctx(step, this.lastState, 0));
  }

  /** The object a step module works with (see steps/index.js). */
  ctx(step, state, dt) {
    const a = this.active;
    const S = this.settings;
    const D = this.describe;
    const st = state || { x: 0, z: 0, onFoot: true, inVehicle: false, driver: false, vehicleType: null, speed: 0, stars: 0 };
    const dist = () => (a.target ? Math.hypot(st.x - a.target.x, st.z - a.target.z) : Infinity);
    return {
      step,
      run: a,
      state: st,
      settings: S,
      emit: this.emit,
      resumed: a.resumed,
      placeName: D.placeName ? D.placeName(step) : step.place || '',
      itemName: D.itemName ? D.itemName(step) : step.item || '',
      vehicleNames: D.vehicleNames ? D.vehicleNames(step) : (step.vehicleTypes || []).join(', '),
      num: D.num || ((n) => String(n)),
      at: (r) => dist() <= r,
      near: (r) => dist() <= r,
      hold(dtHold, ok) {
        a.holdTime = ok ? a.holdTime + dtHold : 0;
        return a.holdTime >= (step.holdSec ?? S.holdSec ?? 1.5);
      },
      dt,
    };
  }

  /** Advance one frame. Returns what happened (see the header). */
  tick(dt, state) {
    const a = this.active;
    if (!a) return null;
    this.lastState = state;
    a.stepTime += dt;
    if (a.stepLeft != null) a.stepLeft -= dt;
    if (a.missionLeft != null) a.missionLeft -= dt;
    const step = this.step;
    // Try the target again if the world was not ready when the step began.
    if (!a.target && (step.place || step.at)) a.target = this.resolve(step);
    if (this.stepType.update(this.ctx(step, state, dt), dt)) {
      if (a.index + 1 >= a.mission.steps.length) return this.finish();
      a.index++;
      this.beginStep(false);
      return { type: 'step', index: a.index };
    }
    if ((a.stepLeft != null && a.stepLeft <= 0) || (a.missionLeft != null && a.missionLeft <= 0)) return this.fail('time');
    return null;
  }

  finish() {
    const { mission, runId } = this.active;
    this.active = null;
    return { type: 'done', mission, runId };
  }

  /** Stop the running mission as failed; keeps what retry() needs. */
  fail(reason) {
    const a = this.active;
    if (!a) return null;
    this.failed = { mission: a.mission, reason, checkpoint: a.checkpoint, carried: [...a.checkpointCarried] };
    this.active = null;
    return { type: 'fail', reason, mission: a.mission };
  }

  /**
   * Start the failed mission again from its last checkpoint. `state` = Shoumik now (the step's
   * start() sees e.g. that the police already left). Returns false when nothing failed.
   */
  retry(state = null) {
    const f = this.failed;
    if (!f) return false;
    if (state) this.lastState = state;
    this.start(f.mission, { from: { index: f.checkpoint, checkpoint: f.checkpoint, carried: f.carried } });
    return true;
  }

  /** Forget the failed mission (the player closed the result screen). */
  clearFailed() { this.failed = null; }

  /** Seconds left on the clock that runs out first, or null when no clock runs. */
  timeLeft() {
    const a = this.active;
    if (!a) return null;
    const t = [a.stepLeft, a.missionLeft].filter((v) => v != null);
    return t.length ? Math.max(0, Math.min(...t)) : null;
  }

  /** The objective line: the step's own text from the data, else the step type's default. */
  objective(state) {
    const step = this.step;
    if (!step) return null;
    if (step.text) return { text: step.text };
    return this.stepType.objective(this.ctx(step, state || this.lastState, 0));
  }

  /** Plain object for the save (save.data.missions.active). */
  snapshot() {
    const a = this.active;
    if (!a) return null;
    return {
      id: a.mission.id,
      runId: a.runId,
      index: a.index,
      checkpoint: a.checkpoint,
      checkpointCarried: [...a.checkpointCarried],
      carried: [...a.carried],
      stepLeft: a.stepLeft,
      missionLeft: a.missionLeft,
    };
  }
}
