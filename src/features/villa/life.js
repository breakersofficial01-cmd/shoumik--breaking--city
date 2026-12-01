// Living in Shoumik Villa: sit on the sofa or the bed (health comes back while he sits),
// watch TV from there, sleep in the bed (the clock jumps ahead, full health, the game is saved
// and he wakes up here after a restart). Numbers: data/villa.json → seats, rest, sleep.
//
// While he sits, a small button bar ("seat bar") offers: Watch TV · Sleep (bed only) · Stand up.
// Keyboard / game buttons work too: Enter (E) = watch TV, Jump (Space) = stand up.
// The TV itself (watch mode) is run by the feature's index.js through hooks.watch().

import { t, formatNumber } from '../../ui/i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class VillaLife {
  /**
   * @param {object} game  @param {object} cfg data/villa.json
   * @param {{toWorld:(x:number,z:number)=>{x:number,z:number}, angle:number,
   *          watch:(seat:object)=>void, isWatching:()=>boolean, stopWatching:()=>void,
   *          prompt:(key:string|null, vars?:object)=>void}} hooks
   */
  constructor(game, cfg, hooks) {
    this.game = game;
    this.cfg = cfg;
    this.hooks = hooks;
    // Seats in world metres (heading turned with the plot).
    this.seats = cfg.seats.list.map((s) => ({ ...s, ...hooks.toWorld(s.x, s.z), heading: s.heading + hooks.angle }));
    this.seat = null;
    this.healAcc = 0;
    this.sleeping = false;

    this.bar = document.createElement('div');
    this.bar.className = 'villa-seatbar';
    this.bar.hidden = true;
    this.bar.addEventListener('click', (e) => this.onBar(e));
    for (const type of ['pointerdown', 'touchstart', 'mousedown']) this.bar.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    game.ui.appendChild(this.bar);

    this.night = document.createElement('div');
    this.night.className = 'villa-sleep';
    this.night.hidden = true;
    game.ui.appendChild(this.night);
  }

  /** The free seat he is standing next to, or null. */
  nearSeat(p) {
    let best = null, bd = this.cfg.seats.reach;
    for (const s of this.seats) {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  /** Enter (E) pressed inside the villa. Returns true when it was used. */
  onAction() {
    const pl = this.game.player;
    if (this.sleeping || pl.dead || pl.mode !== 'onFoot') return false;
    if (this.seat) {
      if (!this.hooks.isWatching()) this.hooks.watch(this.seat);
      return true;
    }
    const s = this.nearSeat(pl.position);
    if (!s) return false;
    this.sitDown(s);
    return true;
  }

  sitDown(s) {
    const g = this.game;
    this.seat = s;
    this.healAcc = 0;
    g.events.emit('player:teleport', { x: s.x, z: s.z, heading: s.heading });
    g.cameraRig.setTarget(g.player, 'villaIndoor', true);
    g.events.emit('player:freeze', { on: true });
    g.events.emit('player:action', { name: 'sit' });
    this.hooks.prompt(null);
    this.showBar();
  }

  /** Jump pressed / Stand up button / something happened to him (died, busted). */
  standUp(alive = true) {
    if (!this.seat || this.sleeping) return;
    if (this.hooks.isWatching()) this.hooks.stopWatching(false);
    const s = this.seat, g = this.game;
    this.seat = null;
    this.bar.hidden = true;
    g.events.emit('player:action', { name: 'sit', on: false });
    g.events.emit('player:freeze', { on: false });
    if (alive && !g.player.dead) {
      // Step forward off the seat (towards the TV).
      g.events.emit('player:teleport', { x: s.x + Math.sin(s.heading) * 0.8, z: s.z + Math.cos(s.heading) * 0.8, heading: s.heading });
      g.cameraRig.setTarget(g.player, 'villaIndoor', true);
    }
  }

  showBar() {
    if (!this.seat) return;
    const b = (act, icon, key) => `<button type="button" data-act="${act}"><span>${icon}</span> ${esc(t(key))}</button>`;
    this.bar.innerHTML = b('tv', '📺', 'villa.watchTv') + (this.seat.kind === 'bed' ? b('sleep', '😴', 'villa.sleep') : '') + b('up', '⬆', 'villa.standUp')
      + `<div class="villa-rest">${esc(t('villa.resting'))}</div>`;
    this.bar.hidden = false;
  }

  hideBar() { this.bar.hidden = true; }

  onBar(e) {
    const act = e.target.closest('button')?.dataset.act;
    if (act === 'tv' && this.seat) this.hooks.watch(this.seat);
    else if (act === 'sleep') this.sleep();
    else if (act === 'up') this.standUp(true);
  }

  /** Sleep in the bed: fade to night, jump the clock, full health, save, wake up. */
  sleep() {
    if (!this.seat || this.seat.kind !== 'bed' || this.sleeping) return;
    const g = this.game, S = this.cfg.sleep, s = this.seat;
    this.sleeping = true;
    this.hideBar();
    this.night.innerHTML = `<div class="villa-zzz">😴 ${esc(t('villa.sleeping'))}</div>`;
    this.night.hidden = false;
    this.night.style.transitionDuration = `${S.fadeSeconds / 3}s`;
    requestAnimationFrame(() => this.night.classList.add('on'));
    const half = (S.fadeSeconds * 1000) / 2;
    setTimeout(() => {
      const hour = g.clock?.hour ?? 0;
      g.events.emit('time:set', { hour: (hour + S.hours) % 24 });
      g.events.emit('player:heal', { full: true });
      g.events.emit('wanted:clear', {});
      // Wake up here after a restart: a free spot next to the bed (data/villa.json → seats).
      const at = { x: s.x + Math.sin(s.heading) * 0.8, z: s.z + Math.cos(s.heading) * 0.8 };
      g.save.data.home = { ...(g.save.data.home || {}), id: this.cfg.place, x: +at.x.toFixed(2), z: +at.z.toFixed(2), heading: +s.heading.toFixed(3) };
      g.events.emit('home:slept', { id: this.cfg.place });
      g.save.flush();
    }, half);
    setTimeout(() => {
      this.night.classList.remove('on');
      this.sleeping = false;
      this.showBar();
      g.events.emit('toast:show', { key: 'villa.slept', vars: { hours: formatNumber(S.hours) } });
    }, half + 400);
    setTimeout(() => { this.night.hidden = true; }, S.fadeSeconds * 1000 + 600);
  }

  /** Healing while seated, and the "sit here" hint while standing inside. */
  update(dt, insideNow) {
    const g = this.game, pl = g.player;
    if (this.seat) {
      this.healAcc += dt;
      if (this.healAcc >= 0.5) {
        if (pl.health && pl.health.value < pl.health.max) g.events.emit('player:heal', { amount: this.cfg.rest.healPerSecond * this.healAcc });
        this.healAcc = 0;
      }
      return;
    }
    if (!insideNow || pl.dead || pl.mode !== 'onFoot') return;
    const s = this.nearSeat(pl.position);
    this.hooks.prompt(s ? (s.kind === 'bed' ? 'villa.sitBed' : 'villa.sitSofa') : null);
  }

  dispose() {
    this.standUp(false);
    this.bar.remove();
    this.night.remove();
  }
}
