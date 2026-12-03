// Weapons HUD: the badge left of the minimap (icon, name, ammo), the crosshair (2026-12-03: on
// phones too; its four ticks open up with the shot spread and turn red over an enemy), the sniper
// scope (black ring + reticle, with the zoom ×), the red aim-assist / lock-on ring and the hit marker.
// Used only by ./index.js.

import * as THREE from 'three';
import { pickName, formatNumber } from '../../ui/i18n.js';

const _v = new THREE.Vector3();
const DEG = Math.PI / 180;

export class WeaponHud {
  constructor(game) {
    this.game = game;
    const ui = game.ui;
    this.badge = document.createElement('div');
    this.badge.id = 'weapon-hud';
    this.badge.innerHTML = '<span class="w-icon"></span><span class="w-name"></span><span class="w-ammo"></span>';
    this.badge.style.setProperty('--weapon-right', `${(game.config.get('ui').minimap?.size || 132) + 24}px`);
    this.cross = document.createElement('div');
    this.cross.id = 'crosshair';
    this.cross.innerHTML = '<i class="ch-t"></i><i class="ch-b"></i><i class="ch-l"></i><i class="ch-r"></i><i class="ch-dot"></i>';
    this.scope = document.createElement('div');
    this.scope.id = 'scope-view';
    this.scope.innerHTML = '<div class="scope-ring"><i class="sc-h"></i><i class="sc-v"></i><i class="sc-dot"></i></div><b class="scope-zoom"></b>';
    this.scope.hidden = true;
    this.minGap = game.config.get('weapons').aim?.crosshairPx ?? 6;
    this.crossKey = '';
    this.lock = document.createElement('div');
    this.lock.id = 'lock-marker';
    this.hit = document.createElement('div');
    this.hit.id = 'hit-marker';
    this.cross.hidden = this.lock.hidden = this.hit.hidden = true;
    ui.prepend(this.scope); // under the rest of the HUD and the touch buttons
    ui.append(this.badge, this.cross, this.lock, this.hit);
    this.hitTimer = 0;
    this.last = '';
  }

  /** w = weapon entry, ammo = number or null (melee), show = false hides the badge. */
  setWeapon(w, ammo, show = true) {
    const key = `${w?.id}|${ammo}|${show}|${this.game.save.data.settings.language}`;
    if (key === this.last) return;
    this.last = key;
    this.badge.hidden = !show || !w;
    if (!w) return;
    this.badge.querySelector('.w-icon').textContent = w.icon || '';
    this.badge.querySelector('.w-name').textContent = pickName(w.name) || w.id;
    const a = this.badge.querySelector('.w-ammo');
    a.textContent = ammo == null ? '' : formatNumber(ammo);
    a.classList.toggle('empty', ammo === 0);
  }

  refresh() { this.last = ''; }

  /**
   * Crosshair: on, red = over an enemy, spreadDeg = how wide the next shot scatters (opens the ticks),
   * scopeZoom > 0 = looking through a scope (scope ring instead of the crosshair).
   */
  showCrosshair(on, red = false, spreadDeg = 0, scopeZoom = 0) {
    const scoped = on && scopeZoom > 0;
    const cam = this.game.camera;
    // Spread angle → pixels on screen (half the screen height is tan(fov / 2) away).
    const focal = (this.game.ui.clientHeight || window.innerHeight) / 2 / Math.tan((cam.fov * DEG) / 2);
    const gap = Math.round(Math.max(this.minGap, Math.tan(spreadDeg * DEG) * focal));
    const key = `${on}|${red}|${gap}|${scopeZoom}`;
    if (key === this.crossKey) return;
    this.crossKey = key;
    this.cross.hidden = !on || scoped;
    this.scope.hidden = !scoped;
    this.cross.classList.toggle('enemy', red);
    this.scope.classList.toggle('enemy', red);
    this.cross.style.setProperty('--gap', `${gap}px`);
    if (scoped) this.scope.querySelector('.scope-zoom').textContent = `${formatNumber(scopeZoom)}×`;
  }

  /** Put the lock-on ring over a target (or hide it with null). */
  showLock(t) {
    if (!t) { this.lock.hidden = true; return; }
    const cam = this.game.camera;
    _v.set(t.x, t.y + t.h * 0.6, t.z).project(cam);
    if (_v.z > 1) { this.lock.hidden = true; return; }
    const r = this.game.ui.getBoundingClientRect();
    this.lock.style.left = `${((_v.x + 1) / 2) * r.width}px`;
    this.lock.style.top = `${((1 - _v.y) / 2) * r.height}px`;
    this.lock.hidden = false;
  }

  flashHit(seconds) {
    this.hitTimer = seconds;
    this.hit.hidden = false;
  }

  update(dt) {
    if (this.hitTimer > 0) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) this.hit.hidden = true;
    }
  }

  dispose() {
    for (const el of [this.badge, this.cross, this.scope, this.lock, this.hit]) el.remove();
  }
}
