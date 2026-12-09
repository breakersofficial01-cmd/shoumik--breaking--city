// Cutscene director (Roadmap 4 M3): plays the `cutscene` and `dialogue` mission steps
// (steps/cutscene.js, steps/dialogue.js). The steps hold no logic of their own: they ask this
// director through ctx.cutscene (runner.js), so a cutscene is pure data in data/missions.json.
//
//   const d = createDirector(game, settings, { actors, resolve })
//   d.play(step, { instant })  → scene   a cinematic scene: letterbox bars, camera shots, subtitles,
//                                         Skip button, HUD + controls hidden, actors on their marks.
//                                         instant = only put everything where the scene ends (a
//                                         mission resumed after a reload never replays a scene).
//   d.say(step, { instant })   → scene   subtitles only (dialogue step): the player keeps playing.
//   d.isDone(scene)  d.skip()  d.stop()  d.update(dt)  d.active (a cinematic is on)  d.dispose()
//
// Everything a scene can do is data (format: src/content/cutsceneValidator.js, maths + positions:
// cutsceneShots.js): actors (Shoumik, people from the crowd, vehicles from the fleet through
// actors.js — never boardable), shots (fixed / orbit / follow / pan, hard cut or `blend`),
// actions per shot (walkTo, driveTo, face, play wave / talk / clap …, board), subtitle lines
// (timed or tap to go on), and `end` (where Shoumik stands, which actors the next step keeps).
//
// Camera: game.cameraRig.director (chaseCamera.js) is called after the chase view each frame, so
// the scene eases in FROM the chase camera and back TO it (settings.cutscene.blendIn / blendOut).
// Low-quality phones: nothing extra is drawn (no lights, shadows or effects) — only DOM bars.
// A paused game (tab hidden, phone upright) pauses the scene with it; it goes on afterwards.
//
// Events: sends cutscene:started { id }, cutscene:ended { id, skipped }, player:freeze,
// player:teleport, player:action, vehicle:board, vehicle:forceExit. Input: game.input.block().

import { log } from '../../core/debug.js';
import { createCutsceneUi } from './cutsceneUi.js';
import { SceneClock, shotPose, resolvePos, ease, lerpPos } from './cutsceneShots.js';

const DEG = Math.PI / 180;
/** Data heading in compass degrees (0 = north, 90 = east) → game heading (forward = sin h, cos h). */
const compass = (deg) => Math.PI - deg * DEG;

export function createDirector(game, settings, { actors, resolve }) {
  const C = settings.cutscene || {};
  let scene = null;      // the running scene (cinematic or dialogue)
  let pose = null;       // camera pose of the current shot this frame { pos, look }
  let from = null;       // pose the current shot / the scene blends from
  let blendT = 0, blendSec = 0;
  let out = null;        // { t, sec, from } easing back to the chase camera after a scene
  let waitFoot = [];     // [fn] to run once Shoumik is on foot (after vehicle:forceExit)
  const cast = new Map(); // actor id → { kind: 'player' | 'person' | 'vehicle', h } (kept between steps)
  const ui = createCutsceneUi(game, { onSkip: () => skip(), onTap: () => scene?.clock.tap() });

  const onKey = (e) => {
    if (!scene?.cinematic || scene.done || e.repeat) return;
    if (e.code === 'Escape' || e.code === 'Space') { e.preventDefault(); skip(); }
  };
  window.addEventListener('keydown', onKey);

  // ---------------------------------------------------------------- positions
  const player = () => game.player;
  const actorPos = (id) => {
    if (id === 'player' || cast.get(id)?.kind === 'player') {
      const p = player();
      if (!p) return null;
      const v = p.vehicle;
      return v ? { x: v.x, z: v.z, heading: v.heading, y: p.position.y - 1 } : { x: p.position.x, z: p.position.z, heading: p.heading, y: p.position.y };
    }
    const c = cast.get(id);
    if (!c || !actors) return null;
    if (c.kind === 'person') return actors.personInfo(c.h);
    const i = actors.info(c.h);
    return i ? { x: i.x, z: i.z, heading: i.heading } : null;
  };
  const envFor = (sc) => ({ spot: (s) => resolve(s), actor: actorPos, ground: (x, z) => game.world.heightAt(x, z), anchor: sc.anchor });
  const pos = (sc, spec, y = 0) => resolvePos(spec, envFor(sc), y);
  /** "player" | actor id | pos spec | compass degrees → game heading from (x, z), or null. */
  const headingTo = (sc, spec, x, z) => {
    if (Number.isFinite(spec)) return compass(spec);
    const p = typeof spec === 'string' ? actorPos(spec) : pos(sc, spec);
    return p ? Math.atan2(p.x - x, p.z - z) : null;
  };

  // ---------------------------------------------------------------- actors
  function spawnActors(sc) {
    for (const [id, c] of cast) { // drop actors that a step's clear() removed
      if (c.kind === 'person' && !actors?.personInfo(c.h)) cast.delete(id);
      if (c.kind === 'vehicle' && !actors?.info(c.h)) cast.delete(id);
    }
    for (const a of sc.step.actors || []) {
      if (!actors && !a.player) continue; // no fleet / crowd (Node tests): only Shoumik
      if (a.player) { cast.set(a.id, { kind: 'player' }); if (a.at) placePlayer(sc, a.at, a.face); continue; }
      const have = cast.get(a.id);
      const at = a.at ? pos(sc, a.at) : null;
      if (!have && !at) { log.warn(`cutscene ${sc.id}: actor "${a.id}" has no spot`); continue; }
      if (a.person) {
        const h = have?.h ?? actors?.spawnPerson(at, a.person, { heading: 0 });
        if (h == null) continue;
        cast.set(a.id, { kind: 'person', h });
        if (at) actors.place(h, at, a.face != null ? headingTo(sc, a.face, at.x, at.z) : null);
        if (a.act) actors.act(h, a.act);
      } else if (a.vehicle) {
        const head = a.face != null && at ? headingTo(sc, a.face, at.x, at.z) : null;
        const h = have?.h ?? actors?.spawnVehicle(a.vehicle, at, { heading: head, rider: a.rider !== false, lane: a.lane || null });
        if (h == null) continue;
        cast.set(a.id, { kind: 'vehicle', h });
        if (a.board) board(h);
      }
    }
  }

  function placePlayer(sc, spec, face) {
    const go = () => {
      const p = pos(sc, spec);
      if (!p) return;
      const h = face != null ? headingTo(sc, face, p.x, p.z) : player()?.heading ?? 0;
      game.events.emit('player:teleport', { x: p.x, z: p.z, heading: h ?? 0 });
    };
    onFoot(go);
  }

  /** Run fn now if Shoumik is on foot, else throw him out of his vehicle and run it once he is out. */
  function onFoot(fn) {
    if ((player()?.mode ?? 'onFoot') === 'onFoot') { fn(); return; }
    if (!waitFoot.length) game.events.emit('vehicle:forceExit');
    waitFoot.push(fn);
  }

  function board(h) {
    const id = actors.vehicleId(h);
    onFoot(() => { game.events.emit('player:freeze', { on: false }); game.events.emit('vehicle:board', { id, passenger: true }); });
  }

  /** One shot action. instant = put it where it ends (skip / resume). */
  function act(sc, a, instant) {
    const c = a.actor === 'player' ? { kind: 'player' } : cast.get(a.actor);
    if (!c) return;
    if (c.kind === 'player') {
      if (a.walkTo) placePlayer(sc, a.walkTo, a.face);
      else if (a.face != null && player()?.mode === 'onFoot') { const p = player().position; game.events.emit('player:teleport', { x: p.x, z: p.z, heading: headingTo(sc, a.face, p.x, p.z) ?? player().heading }); }
      if (a.play && !instant && player()?.mode === 'onFoot') game.events.emit('player:action', { name: a.play });
      return;
    }
    if (c.kind === 'person') {
      const me = actors.personInfo(c.h);
      if (!me) return;
      if (a.walkTo) {
        const to = pos(sc, a.walkTo);
        if (!to) return;
        if (instant) actors.place(c.h, to, a.face != null ? headingTo(sc, a.face, to.x, to.z) : Math.atan2(to.x - me.x, to.z - me.z));
        else { actors.walkTo(c.h, to, { run: !!a.run }); sc.after.push({ h: c.h, face: a.face, then: a.then }); }
      } else if (a.face != null) {
        const head = headingTo(sc, a.face, me.x, me.z);
        if (instant) actors.place(c.h, me, head); else actors.face(c.h, head);
      }
      if (a.play !== undefined && !instant) actors.act(c.h, a.play);
      return;
    }
    if (c.kind === 'vehicle') {
      if (a.driveTo) {
        const to = pos(sc, a.driveTo);
        if (!to) return;
        if (instant) actors.placeVehicle(c.h, to, a.face != null ? headingTo(sc, a.face, to.x, to.z) : null);
        else actors.drive(c.h, [to], { cruise: a.cruise ?? C.driveCruise ?? 0.7 });
        sc.drives.push({ h: c.h, to, face: a.face });
      }
      if (a.board) board(c.h);
    }
  }

  /** People who reached their walk mark: turn to `face`, then play `then` (wave, talk…). */
  function followUps() {
    for (const f of scene.after) {
      const me = actors.personInfo(f.h);
      if (!me?.arrived) continue;
      if (f.face != null) actors.face(f.h, headingTo(scene, f.face, me.x, me.z));
      if (f.then) actors.act(f.h, f.then);
      f.done = true;
    }
    scene.after = scene.after.filter((f) => !f.done);
  }

  // ---------------------------------------------------------------- scenes
  function begin(step, cinematic, instant) {
    if (scene && !scene.done) finish(false); // a new scene replaces a non-blocking dialogue
    const sc = {
      id: step.id || step.type, step, cinematic, done: false, skipped: false,
      anchor: step.place || step.at ? resolve(step) : (player() ? { x: player().position.x, z: player().position.z } : null),
      clock: new SceneClock(cinematic ? step.shots : [{ lines: step.lines }], C),
      fired: new Set(), after: [], drives: [], instant: !!instant, started: false,
    };
    scene = sc;
    return sc;
  }

  /** First frame of a scene (actors need a running world, so not inside the step's start()). */
  function enter(sc) {
    sc.started = true;
    if (sc.instant) { if (sc.cinematic) { spawnActors(sc); endState(sc, true); } sc.done = true; scene = null; return; }
    if (!sc.cinematic) return;
    spawnActors(sc);
    game.input?.block('cutscene', true);
    game.events.emit('player:freeze', { on: true });
    ui.hud(true);
    ui.bars(true);
    ui.skippable(sc.step.skippable !== false);
    out = null;
    from = null;
    blendT = 0;
    blendSec = C.blendIn ?? 0.6;
    game.cameraRig.director = applyCamera;
    game.events.emit('cutscene:started', { id: sc.id });
  }

  /** Everything where the scene ends: remaining walks / drives on their marks, Shoumik on his end spot. */
  function endState(sc, instant) {
    for (const [i, s] of (sc.step.shots || []).entries()) {
      for (const [j, a] of (s.do || []).entries()) if (!sc.fired.has(`${i}:${j}`)) { sc.fired.add(`${i}:${j}`); act(sc, a, true); }
    }
    for (const f of sc.after) { const me = actors.personInfo(f.h); if (me) actors.place(f.h, me, f.face != null ? headingTo(sc, f.face, me.x, me.z) : null); }
    // Walks / drives not finished yet: snap to the mark.
    for (const d of sc.drives) { const i = actors.info(d.h); if (i && !i.arrived && (instant || sc.skipped)) actors.placeVehicle(d.h, d.to, d.face != null ? headingTo(sc, d.face, d.to.x, d.to.z) : null); }
    const E = sc.step.end || {};
    if (E.player) placePlayer(sc, E.player, E.face);
    else if (player()?.vehicle?.tags?.mission && E.stayIn !== true) onFoot(() => {}); // step off the cutscene ride
    for (const id of E.keep || []) { const c = cast.get(id); if (c && c.kind !== 'player') actors.keep(c.h); }
    for (const [id, c] of cast) if (c.kind === 'player' || !(E.keep || []).includes(id)) cast.delete(id);
  }

  function finish(skipped) {
    const sc = scene;
    if (!sc) return;
    sc.skipped = skipped;
    if (sc.cinematic && sc.started) {
      endState(sc, false);
      game.input?.block('cutscene', false);
      game.events.emit('player:freeze', { on: false });
      ui.hud(false);
      ui.bars(false);
      ui.skippable(false);
      // Ease back to the chase camera, which looks from behind Shoumik again.
      const rig = game.cameraRig;
      if (rig.target) { rig.yaw = rig.target.heading ?? rig.yaw; rig.pitch = rig.mode.pitch; }
      out = pose ? { t: 0, sec: C.blendOut ?? 0.7, from: pose } : null;
      if (!out) rig.director = null;
      game.events.emit('cutscene:ended', { id: sc.id, skipped });
    }
    ui.say(null);
    sc.done = true;
    scene = null;
  }

  function skip() { if (scene?.cinematic && scene.started && scene.step.skippable !== false) finish(true); }

  /** Called by the chase camera every frame after its own view (game.cameraRig.director). */
  function applyCamera(camera, dt) {
    const chase = { pos: { x: camera.position.x, y: camera.position.y, z: camera.position.z }, look: lookPoint(camera) };
    if (out) {
      out.t += dt;
      const k = ease(out.sec > 0 ? out.t / out.sec : 1);
      setCam(camera, { pos: lerpPos(out.from.pos, chase.pos, k), look: lerpPos(out.from.look, chase.look, k) });
      if (out.t >= out.sec) { out = null; pose = null; if (game.cameraRig.director === applyCamera) game.cameraRig.director = null; }
      return;
    }
    if (!scene?.cinematic) return;
    const S = scene.clock.current;
    const p = S ? shotPose(S.shot.camera, scene.clock.t, S.sec, envFor(scene), C) : null;
    if (p) pose = p;
    if (!pose) return;
    if (!from) from = chase; // blend in from the chase view
    blendT += dt;
    const k = blendSec > 0 ? ease(blendT / blendSec) : 1;
    setCam(camera, k >= 1 ? pose : { pos: lerpPos(from.pos, pose.pos, k), look: lerpPos(from.look, pose.look, k) });
  }

  function lookPoint(camera) {
    // camera looks down its local -Z: forward = rotate (0, 0, -1) by its quaternion.
    const q = camera.quaternion;
    const x = -(2 * (q.x * q.z + q.w * q.y)), y = -(2 * (q.y * q.z - q.w * q.x)), z = -(1 - 2 * (q.x * q.x + q.y * q.y));
    return { x: camera.position.x + x * 10, y: camera.position.y + y * 10, z: camera.position.z + z * 10 };
  }
  function setCam(camera, p) {
    camera.position.set(p.pos.x, p.pos.y, p.pos.z);
    camera.lookAt(p.look.x, p.look.y, p.look.z);
  }

  return {
    get active() { return !!scene?.cinematic && !scene.done; },
    get scene() { return scene; },
    get cast() { return cast; },
    play(step, { instant = false } = {}) { return begin(step, true, instant); },
    say(step, { instant = false } = {}) { return begin(step, false, instant); },
    isDone: (sc) => !sc || sc.done,
    skip,
    /**
     * Stop at once (the mission failed, was quit or ended): no end positions, camera back to
     * normal. keepTalk = a running dialogue (subtitles only) may finish its lines.
     */
    stop({ keepTalk = false } = {}) {
      if (scene?.cinematic && scene.started) { scene.step = { ...scene.step, shots: [], end: { keep: [] } }; finish(true); }
      else if (scene && !(keepTalk && !scene.cinematic)) { ui.say(null); scene.done = true; scene = null; }
      waitFoot = [];
      cast.clear();
    },
    update(dt) {
      if (waitFoot.length && (player()?.mode ?? 'onFoot') === 'onFoot') { const fns = waitFoot; waitFoot = []; fns.forEach((f) => f()); }
      const sc = scene;
      if (!sc || sc.done) return;
      if (!sc.started) { enter(sc); if (sc.done) return; }
      const r = sc.clock.advance(dt);
      if (r.shot != null) {
        if (r.shot > 0) { from = pose; blendT = 0; blendSec = sc.clock.current.shot.blend ?? 0; } // hard cut unless blend
      }
      const S = sc.clock.current;
      if (sc.cinematic && S) {
        for (const [j, a] of (S.shot.do || []).entries()) {
          const key = `${sc.clock.index}:${j}`;
          if (!sc.fired.has(key) && sc.clock.t >= (a.at ?? 0)) { sc.fired.add(key); act(sc, a, false); }
        }
        followUps();
      }
      if (r.line !== undefined) ui.say(r.line);
      if (r.done) finish(false);
    },
    dispose() {
      this.stop();
      window.removeEventListener('keydown', onKey);
      if (game.cameraRig?.director === applyCamera) game.cameraRig.director = null;
      ui.dispose();
    },
  };
}
