// Feature: villa (owner request 2026-12-01) — Shoumik Villa, his own house by Dhanmondi Lake.
// The outside is a landmark (src/world/landmarks/villa.js, place "shoumik-villa"); this feature
// does everything inside:
//   - the rooms (./interior.js): living room + dining, bedroom, study; a swinging front door
//   - walking in: short fade, closer indoor camera, the room lights itself (no rain inside), and
//     the police / army stop chasing him (ALL wanted stars cleared, owner 2026-12-01)
//   - sit on the sofa or the bed → health comes back; sleep in the bed (./life.js)
//   - watch TV (./tvApp.js): the camera moves in front of the TV and a YouTube app sits exactly
//     over the 3D picture — browse Breaking School / Breaking Biology uploads and Shorts, Popular
//     Shorts, trending (no search: owner 2026-12-02), play it in YouTube's own player. Off = the
//     Breaking School logo (./screens.js).
// Numbers: data/villa.json.
//
// Events  listens input:action, input:jump, wanted:changed, player:died, player:busted,
//                 jail:entered, language:changed
//         sends   interior:changed { inside, id: 'villa' }, prompt:show / prompt:hide { id: 'villa' },
//                 toast:show, map:blips { id: 'villa' }, player:teleport / freeze / action / heal,
//                 wanted:clear, time:set, home:slept, tv:watching { on }, tv:playing { id, on }
// Debug: BC.villa (site, enter(), sit(id), watch(), stopWatching(), sleep(), tv, life).

import * as THREE from 'three';
import { log, debugLine } from '../../core/debug.js';
import { COLLIDE } from '../../world/collision.js';
import { VILLA_SHELL as S, VILLA_YARD } from '../../world/landmarks/villa.js';
import { buildInterior, INNER } from './interior.js';
import { VillaScreens } from './screens.js';
import { VillaLife } from './life.js';
import { TvApp } from './tvApp.js';

let game = null;
let cfg = null;
let site = null;
let root = null;
let mats = null;
let screens = null;
let life = null;
let tv = null;
let door = null;
let fadeEl = null;
let inside = false;
let stars = 0;
let watching = null;      // id of the TV being watched, or null
let promptKey = null;
let offs = [];
const tmp = new THREE.Vector3();

const local = (x, z) => { const c = Math.cos(site.angle), n = Math.sin(site.angle), dx = x - site.cx, dz = z - site.cz; return { x: dx * c - dz * n, z: dx * n + dz * c }; };
const toWorld = (x, z) => { const c = Math.cos(site.angle), n = Math.sin(site.angle); return { x: site.cx + x * c + z * n, z: site.cz - x * n + z * c }; };

/** Room lights itself (same look day and night): adds surface colour × amount as emission. */
function selfLit(mat, amount) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSelfLight = { value: amount };
    sh.fragmentShader = `uniform float uSelfLight;\n${sh.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uSelfLight;');
  };
  mat.customProgramCacheKey = () => `selfLit${amount}`;
  return mat;
}

function prompt(key, vars) {
  if (key === promptKey) return;
  promptKey = key;
  if (key) game.events.emit('prompt:show', { id: 'villa', key, vars });
  else game.events.emit('prompt:hide', { id: 'villa' });
}

function fade() {
  fadeEl.hidden = false;
  requestAnimationFrame(() => fadeEl.classList.add('on'));
  setTimeout(() => fadeEl.classList.remove('on'), (cfg.fadeSeconds * 1000) / 2);
  setTimeout(() => { fadeEl.hidden = true; }, cfg.fadeSeconds * 1000 + 50);
}

// ---- the front door: one wooden leaf hinged on the left, swings inwards when he is close
function makeDoor() {
  const D = cfg.door, w = S.door * 2, h = 2.38;
  const pivot = new THREE.Group();
  const hinge = toWorld(-S.door, S.z1 - S.wall / 2);
  pivot.position.set(hinge.x, site.y, hinge.z);
  pivot.rotation.y = site.angle;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), new THREE.MeshLambertMaterial({ color: D.color }));
  leaf.position.set(w / 2, h / 2, 0);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshLambertMaterial({ color: D.handle }));
  knob.position.set(w - 0.15, 1.05, 0.06);
  pivot.add(leaf, knob);
  root.add(pivot);
  return { pivot, open: 0 };
}

// ---- inside / outside
function setInside(on) {
  if (on === inside) return;
  inside = on;
  fade();
  game.world.sky.indoorLight = on ? cfg.indoorLight.ambient : 0;
  game.events.emit('interior:changed', { inside: on, id: on ? 'villa' : null });
  game.cameraRig.setTarget(game.player, on ? 'villaIndoor' : 'onFoot');
  if (!on) { prompt(null); return; }
  if (stars > 0 && cfg.safeHouse.clearWanted) {
    game.events.emit('wanted:clear', {});
    game.events.emit('toast:show', { key: 'villa.safe' });
  } else {
    game.events.emit('toast:show', { key: 'villa.welcome' });
  }
}

// ---- TV watch mode
/** Where the eye goes so the TV picture covers data/villa.json → tv.screenFill of the view. */
function eyeFor(id) {
  const tvc = cfg.tvs[id], cam = game.camera;
  const vt = Math.tan((cam.fov * Math.PI) / 360), ht = vt * cam.aspect;
  const fill = cfg.tv.screenFill;
  const dist = Math.max(tvc.width / fill / 2 / ht, tvc.height / (fill * 0.82) / 2 / vt);
  const p = toWorld(tvc.x, tvc.z + tvc.facing * dist);
  return { x: p.x, y: site.y + tvc.y, z: p.z, heading: site.angle + (tvc.facing > 0 ? Math.PI : 0) };
}

function watch(seat) {
  if (watching || !screens) return;
  watching = seat.tv;
  life.hideBar();
  prompt(null);
  screens.setOn(watching, true);
  game.cameraRig.setInside(eyeFor(watching), { yaw: 0, pitch: 0 });
  game.cameraRig.insidePitch = 0;
  game.audio?.setDuck?.(cfg.tv.duckGameSound);
  tv.open();
  game.events.emit('tv:watching', { on: true, tv: watching });
}

function stopWatching(showBar = true) {
  if (!watching) return;
  tv.close();
  screens.setOn(watching, false);
  watching = null;
  game.cameraRig.setInside(null);
  game.cameraRig.setTarget(game.player, 'villaIndoor', true);
  game.audio?.setDuck?.(1);
  game.events.emit('tv:watching', { on: false });
  if (showBar) life.showBar();
}

/** The TV picture's rectangle on screen (CSS pixels inside game.ui). */
function screenRect() {
  const corners = screens.corners(watching);
  if (!corners) return null;
  const cam = game.camera;
  cam.updateMatrixWorld();
  const box = game.ui.getBoundingClientRect();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of corners) {
    tmp.copy(c).project(cam);
    const x = ((tmp.x + 1) / 2) * box.width, y = ((1 - tmp.y) / 2) * box.height;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { left: Math.round(x0), top: Math.round(y0), width: Math.round(x1 - x0), height: Math.round(y1 - y0) };
}

function onAction() {
  if (!inside || game.paused || watching) return;
  life.onAction();
}

export default {
  id: 'villa',

  async init(g) {
    game = g;
    cfg = g.config.get('villa');
    site = g.world.landmarks?.sites.find((s) => s.id === cfg.place) || null;
    if (!site) { log.warn(`villa: no landmark for place "${cfg.place}" — the villa is off`); return; }
    g.cameraRig.cfg.villaIndoor = cfg.camera; // the indoor camera mode (ChaseCamera reads cfg[mode])
    root = new THREE.Group();
    root.name = 'villa';
    g.scene.add(root);
    const L = g.world.landmarks;
    mats = { lit: selfLit(new THREE.MeshLambertMaterial({ map: g.world.shared.facadeMaterial.map, vertexColors: true }), cfg.indoorLight.selfLight) };

    // Rooms + furniture (one lit and one glow mesh) and their colliders.
    const place = buildInterior(site, cfg);
    for (const [key, mat] of [['lit', mats.lit], ['glow', L.materials.glow]]) {
      if (place.builders[key].isEmpty) continue;
      const mesh = new THREE.Mesh(place.builders[key].build(), mat);
      mesh.matrixAutoUpdate = false;
      mesh.name = `villa-${key}`;
      root.add(mesh);
    }
    for (const c of place.colliders) g.world.collision.add(c.x0, c.z0, c.x1, c.z1, c.camera ? COLLIDE.SOLID | COLLIDE.CAMERA : COLLIDE.SOLID);
    door = makeDoor();

    screens = new VillaScreens(g, cfg, toWorld, site, root);
    try { await screens.build(VILLA_YARD); } catch (err) { log.error('villa: TV / logo pictures failed', err); }
    tv = new TvApp(g, cfg.tv, { onPower: () => stopWatching(true) });
    life = new VillaLife(g, cfg, { toWorld, angle: site.angle, watch, isWatching: () => !!watching, stopWatching, prompt });

    fadeEl = document.createElement('div');
    fadeEl.className = 'hotel-fade';
    fadeEl.hidden = true;
    fadeEl.style.pointerEvents = 'none';
    fadeEl.style.transitionDuration = `${cfg.fadeSeconds / 2}s`;
    g.ui.appendChild(fadeEl);

    const gate = toWorld(0, VILLA_YARD.half + 4);
    const sendBlip = () => g.events.emit('map:blips', {
      id: 'villa',
      points: [{ id: 'shoumik-villa', x: gate.x, z: gate.z, color: '#ffb21e', icon: '🏡', label: site.place.name, group: 'homes', big: true, routeable: true }],
    });
    sendBlip();

    offs = [
      g.events.on('input:action', onAction),
      g.events.on('input:jump', () => { if (!game.paused && !watching) life.standUp(true); }),
      g.events.on('wanted:changed', ({ stars: n = 0 }) => { stars = n; }),
      g.events.on('player:died', () => { stopWatching(false); life.standUp(false); }),
      g.events.on('player:busted', () => { stopWatching(false); life.standUp(false); }),
      g.events.on('jail:entered', () => { stopWatching(false); life.standUp(false); }),
      g.events.on('language:changed', () => { if (life.seat && !watching) life.showBar(); if (tv.isOpen) tv.render(); }),
      g.events.on('game:ready', sendBlip),
    ];
    g.villa = {
      site, get inside() { return inside; }, get watching() { return watching; }, tv, life, screens,
      /** Debug / tools: stand just inside the front door. */
      enter: () => { const p = toWorld(0, S.z1 - 1.5); g.events.emit('player:teleport', { x: p.x, z: p.z, heading: site.angle + Math.PI }); },
      sit: (id = 'sofa') => { const s = life.seats.find((x) => x.id === id); if (s) life.sitDown(s); },
      watch: () => { if (life.seat) watch(life.seat); },
      stopWatching: () => stopWatching(true),
      sleep: () => life.sleep(),
      doorOf: () => toWorld(0, VILLA_YARD.half + 3),
    };
    log.info(`villa: Shoumik Villa @ ${site.cx.toFixed(0)},${site.cz.toFixed(0)}`);
  },

  update(dt) {
    if (!site) return;
    const pl = game.player;
    if (!pl) return;
    const p = pl.position;
    const d = Math.hypot(site.cx - p.x, site.cz - p.z);
    root.visible = d < cfg.showDistance;
    // Door swings open (inwards) when he is close.
    const dp = toWorld(0, S.z1);
    const want = Math.hypot(dp.x - p.x, dp.z - p.z) < cfg.door.openDistance ? 1 : 0;
    door.open += Math.sign(want - door.open) * Math.min(Math.abs(want - door.open), cfg.door.speed * dt);
    door.pivot.rotation.y = site.angle + door.open * 1.45;
    // Inside the ground floor?
    const l = local(p.x, p.z);
    const now = pl.mode === 'onFoot' && !pl.dead && l.x > INNER.x0 && l.x < INNER.x1 && l.z > INNER.z0 && l.z < INNER.z1;
    setInside(now);
    // Keep the indoor camera (a teleport resets the chase camera to 'onFoot').
    if (inside && !watching && pl.mode === 'onFoot' && game.cameraRig.mode !== cfg.camera) game.cameraRig.setTarget(pl, 'villaIndoor');
    life.update(dt, inside && !watching);
    if (watching) {
      // The eye follows a changed window size; the TV app follows the picture.
      game.cameraRig.inside = eyeFor(watching);
      if (!tv.full) tv.setRect(screenRect());
    }
    debugLine('villa', inside ? `villa${life.seat ? ` · ${life.seat.id}` : ''}${watching ? ` · TV ${watching}` : ''}` : '');
  },

  dispose() {
    if (!site) return;
    stopWatching(false);
    life?.dispose();
    tv?.dispose();
    screens?.dispose();
    offs.forEach((off) => off());
    offs = [];
    fadeEl?.remove();
    root?.removeFromParent();
    if (inside && game.world.sky) game.world.sky.indoorLight = 0;
    game.events.emit('prompt:hide', { id: 'villa' });
    game.villa = null;
  },
};
