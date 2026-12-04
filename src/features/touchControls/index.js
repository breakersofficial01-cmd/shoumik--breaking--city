// Feature: touch controls (mobile). Left side = floating joystick, right side drag =
// camera, plus the action buttons. Everything writes into game.input, exactly like the
// keyboard does. Layout + sensitivity: data/controls.json → touch.
// Shown on touch devices (or with ?touch=1 for testing on a computer).
// Session 7: Settings → control size / left-handed layout (applyLayout, settings:controls event);
// buttons with drivingOnly (radio) are hidden on foot. 2026-12-03: gunOnly (নিশানা = aim) only with a
// gun in hand on foot, scopeOnly (জুম) only while looking through a scope (event controls:gun).
// 2026-12-04 (owner): while aiming, the left side splits — lower part = joystick (move), upper part
// (data/controls.json → touch.aimLookTop) = drag to turn the aim, so the right thumb can hold আঘাত.
// Each look zone tracks its own finger, so both thumbs can turn the camera at once.

import { debug } from '../../core/debug.js';
import { t } from '../../ui/i18n.js';

let game = null;
let cfg = null;
let root = null;
let offs = [];
let stick = null; // { id, cx, cy } while a finger is on the joystick
let stickRadius = 58;

function setKnob(dx, dy) {
  root.querySelector('.joy-knob').style.transform = `translate(${dx}px, ${dy}px)`;
}

function placeBase(x, y) {
  const base = root.querySelector('.joy-base');
  if (x == null) {
    base.style.left = base.style.top = '';
    base.classList.remove('active');
  } else {
    base.style.left = `${x}px`;
    base.style.top = `${y}px`;
    base.classList.add('active');
  }
}

function bindJoystick(zone) {
  const j = cfg.joystick;
  zone.addEventListener('pointerdown', (e) => {
    if (stick) return;
    zone.setPointerCapture(e.pointerId);
    stick = { id: e.pointerId, cx: e.clientX, cy: e.clientY };
    placeBase(e.clientX, e.clientY);
    game.input.setTouchMove(0, 0, true);
  });
  zone.addEventListener('pointermove', (e) => {
    if (!stick || e.pointerId !== stick.id) return;
    const dx0 = e.clientX - stick.cx;
    const dy0 = e.clientY - stick.cy;
    let dx = dx0;
    let dy = dy0;
    const len = Math.hypot(dx, dy);
    if (len > stickRadius) { dx *= stickRadius / len; dy *= stickRadius / len; }
    setKnob(dx, dy);
    let mag = Math.min(1, len / stickRadius);
    mag = mag < j.deadzone ? 0 : (mag - j.deadzone) / (1 - j.deadzone);
    // direction * strength; screen-up means forward
    const n = len || 1;
    game.input.setTouchMove((dx0 / n) * mag, (-dy0 / n) * mag, true);
  });
  const end = (e) => {
    if (!stick || e.pointerId !== stick.id) return;
    stick = null;
    setKnob(0, 0);
    placeBase(null);
    game.input.setTouchMove(0, 0, false);
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
}

/** A drag-to-look area (right side; upper left while aiming). One finger per zone. */
function bindLook(zone) {
  let lookId = null, lookX = 0, lookY = 0;
  zone.addEventListener('pointerdown', (e) => {
    if (lookId !== null) return;
    zone.setPointerCapture(e.pointerId);
    lookId = e.pointerId;
    lookX = e.clientX;
    lookY = e.clientY;
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    game.input.addLook((e.clientX - lookX) * cfg.lookSensitivity, (e.clientY - lookY) * cfg.lookSensitivity);
    lookX = e.clientX;
    lookY = e.clientY;
  });
  const end = (e) => { if (e.pointerId === lookId) lookId = null; };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
  zone.addEventListener('lostpointercapture', end); // the aim zone hides when aiming stops
}

/** Settings → control size and left-handed layout (save.data.settings.controlSize / controlLayout). */
function applyLayout() {
  const st = game.save.data.settings;
  const k = cfg.sizes?.[st.controlSize] ?? 1;
  const left = st.controlLayout === 'left';
  root.classList.toggle('mirrored', left);
  for (const size of Object.keys(cfg.sizes || {})) root.classList.toggle(`size-${size}`, st.controlSize === size);
  const j = cfg.joystick;
  root.style.setProperty('--joy-size', `${j.radius * 2 * k}px`);
  root.style.setProperty('--joy-knob', `${j.knob * 2 * k}px`);
  root.style.setProperty('--joy-left', `${j.left * k}px`);
  root.style.setProperty('--joy-bottom', `${j.bottom * k}px`);
  root.querySelectorAll('.touch-btn').forEach((el) => {
    const b = cfg.buttons.find((x) => x.action === el.dataset.action);
    el.style.width = el.style.height = `${b.size * k}px`;
    const side = `calc(env(safe-area-inset-${left ? 'left' : 'right'}, 0px) + ${b.right * k}px)`;
    el.style.right = left ? '' : side;
    el.style.left = left ? side : '';
    el.style.bottom = `calc(env(safe-area-inset-bottom, 0px) + ${b.bottom * k}px)`;
  });
  stickRadius = j.radius * k;
}

function makeButtons() {
  for (const b of cfg.buttons) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `touch-btn touch-${b.action}${b.drivingOnly ? ' driving-only' : ''}${b.flyingOnly ? ' flying-only' : ''}${b.gunOnly ? ' gun-only' : ''}${b.scopeOnly ? ' scope-only' : ''}`;
    el.dataset.action = b.action;
    el.dataset.label = b.label;
    el.dataset.onFoot = b.label;
    el.dataset.driving = b.drivingLabel || b.label;
    el.dataset.plane = b.planeLabel || b.drivingLabel || b.label; // Roadmap 2 S10: throttle + / −
    el.textContent = t(b.label);
    const set = (down) => (e) => {
      e.preventDefault();
      game.input.usingTouch = true; // phones aim with aim assist (weapons feature)
      if (down) el.setPointerCapture(e.pointerId);
      el.classList.toggle('down', down);
      game.input.setButton(b.action, down);
    };
    el.addEventListener('pointerdown', set(true));
    el.addEventListener('pointerup', set(false));
    el.addEventListener('pointercancel', set(false));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    root.appendChild(el);
  }
}

function show() {
  root.hidden = false;
}

export default {
  id: 'touchControls',

  init(g) {
    game = g;
    cfg = g.config.get('controls').touch;
    const j = cfg.joystick;
    root = document.createElement('div');
    root.id = 'touch';
    root.hidden = true;
    root.innerHTML = `
      <div class="touch-zone touch-move"></div>
      <div class="touch-zone touch-look"></div>
      <div class="touch-zone touch-aimlook"></div>
      <div class="joy-base"><div class="joy-knob"></div></div>`;
    root.style.setProperty('--joy-size', `${j.radius * 2}px`);
    root.style.setProperty('--joy-knob', `${j.knob * 2}px`);
    root.style.setProperty('--joy-left', `${j.left}px`);
    root.style.setProperty('--joy-bottom', `${j.bottom}px`);
    g.ui.appendChild(root);
    bindJoystick(root.querySelector('.touch-move'));
    bindLook(root.querySelector('.touch-look'));
    bindLook(root.querySelector('.touch-aimlook')); // upper left while aiming
    root.style.setProperty('--aim-look-top', `${cfg.aimLookTop * 100}%`);
    makeButtons();
    applyLayout();

    const isTouch = window.matchMedia('(pointer: coarse)').matches || debug.flag('touch') === '1';
    if (isTouch) { show(); g.input.usingTouch = true; }
    else window.addEventListener('touchstart', show, { once: true, passive: true }); // hybrid laptops
    const relabel = () => root.querySelectorAll('.touch-btn').forEach((el) => { el.textContent = t(el.dataset.label); });
    offs = [
      g.events.on('language:changed', relabel),
      g.events.on('settings:controls', applyLayout),
      g.events.on('radio:available', ({ on }) => root.classList.toggle('radio', !!on)), // রেডিও button
      // 2026-12-03 (weapons feature): নিশানা with a gun in hand, জুম while looking through a scope.
      // 2026-12-04 (arsenal feature): in his tank / attack helicopter the Attack button fires (also while flying).
      g.events.on('controls:armed', ({ on }) => root.classList.toggle('armed', !!on)),
      g.events.on('controls:gun', ({ on, scope, aiming }) => {
        root.classList.toggle('gun', !!on);
        root.classList.toggle('scope', !!scope);
        root.classList.toggle('aiming', !!aiming);
      }),
      // In a vehicle the same buttons mean Exit / Gas / Handbrake (data/controls.json → drivingLabel).
      // Roadmap 2 S9: 'flying' = driving labels + the up / down buttons, no attack / sprint / jump / weapon.
      // Roadmap 2 S10: 'plane' = like flying, but ▲ / ▼ are throttle + / − (planeLabel).
      g.events.on('controls:mode', ({ mode }) => {
        const plane = mode === 'plane';
        root.classList.toggle('flying', mode === 'flying' || plane);
        if (mode === 'flying' || plane) mode = 'driving';
        root.classList.toggle('driving', mode === 'driving');
        root.querySelectorAll('.touch-btn').forEach((el) => { el.dataset.label = plane ? el.dataset.plane : mode === 'driving' ? el.dataset.driving : el.dataset.onFoot; });
        relabel();
      }),
    ];
  },

  update() {},

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    window.removeEventListener('touchstart', show);
    root?.remove();
    root = null;
  },
};
