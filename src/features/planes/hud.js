// Plane HUD (Roadmap 2 S10): name, km/h, height, throttle, the stall warning and a health bar at
// the top of the screen while Shoumik flies a plane. Used only by the planes feature. Same look as
// the helicopter HUD (src/ui/vibe.css → #plane-hud).

import { t, pickName, formatNumber } from '../../ui/i18n.js';

export class PlaneHud {
  constructor(game) {
    this.game = game;
    this.timer = 0;
    const el = document.createElement('div');
    el.id = 'plane-hud';
    el.hidden = true;
    el.innerHTML = '<span class="drive-name"></span><span class="drive-speed"></span><span class="heli-alt"></span><span class="plane-thr"></span><b class="plane-stall" hidden></b><span class="heli-hpbar"><i class="heli-hp"></i></span>';
    game.ui.appendChild(el);
    this.el = el;
  }

  /** Show the HUD for plane `d` (null = hide). */
  update(dt, d) {
    const el = this.el;
    if (el.hidden === !!d) el.hidden = !d;
    if (!d) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.15;
    const alt = Math.max(0, d.y - this.game.world.heightAt(d.x, d.z));
    el.querySelector('.drive-name').textContent = `✈️ ${pickName(d.T.name)}`;
    el.querySelector('.drive-speed').textContent = t('vehicle.speed', { speed: formatNumber(Math.round(d.speed * 3.6)) });
    el.querySelector('.heli-alt').textContent = t('heli.alt', { alt: formatNumber(Math.round(alt)) });
    el.querySelector('.plane-thr').textContent = t('plane.throttle', { n: formatNumber(Math.round(d.throttle * 100)) });
    const stall = el.querySelector('.plane-stall');
    stall.hidden = !d.stalled;
    if (d.stalled) stall.textContent = t('plane.stall');
    el.querySelector('.heli-hp').style.width = `${Math.round(Math.max(0, d.health / d.T.health) * 100)}%`;
  }

  dispose() { this.el.remove(); }
}
