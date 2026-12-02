// Roadmap 3 C2: the "travel to another city" menu (opened at a travel counter or the toll plaza).
// One row per other city: unlock it with Taka (once), or go (pay the trip fare). Cities that are
// not built yet (data/cities.json → ready: false) show "coming soon" — with ?debug=1 they can be
// visited for testing (they load the shared data, i.e. a copy of Breaking City).
//
//   const menu = new TravelMenu(game, { onGo(cityId, mode), canTravel() -> stringKey|null })
//   menu.open(mode)   menu.close()   menu.isOpen

import { createOverlay } from '../../ui/overlay.js';
import { t, pickName, formatMoney } from '../../ui/i18n.js';
import { debug } from '../../core/debug.js';
import { isCityUnlocked, cityUnlockPrice } from '../../core/city.js';
import { fareFor } from '../../entities/transit/fares.js';

export class TravelMenu {
  constructor(game, cfg, hooks) {
    this.game = game;
    this.cfg = cfg;
    this.hooks = hooks;
    this.mode = null;
    this.ov = createOverlay(game, { id: 'travel-menu', reason: 'travelMenu', className: 'travel-menu' });
    this.ov.panel.innerHTML = `
      <h2 class="travel-title"></h2>
      <p class="panel-note travel-note"></p>
      <div class="travel-list"></div>
      <p class="travel-msg"></p>
      <button type="button" class="panel-close travel-close"></button>`;
    this.ov.panel.querySelector('.travel-close').addEventListener('click', () => this.close());
  }

  get isOpen() { return this.ov.isOpen; }

  open(mode) {
    this.mode = mode;
    this.render();
    this.ov.open();
  }

  close() { this.ov.close(); }

  say(key, vars) {
    this.ov.panel.querySelector('.travel-msg').textContent = key ? t(key, vars) : '';
  }

  render(msgKey = null, msgVars = null) {
    const g = this.game;
    const M = this.cfg.modes[this.mode];
    const P = this.ov.panel;
    P.querySelector('.travel-title').textContent = t('travel.title', { icon: M.icon });
    P.querySelector('.travel-note').textContent = t(`travel.by.${this.mode}`, { fare: formatMoney(fareFor(g, M.fare)) });
    P.querySelector('.travel-close').textContent = t('travel.close');
    const list = P.querySelector('.travel-list');
    list.innerHTML = '';
    const citiesCfg = g.config.get('cities');
    for (const city of citiesCfg.cities) {
      if (city.id === g.cityId) continue;
      const test = !city.ready && debug.enabled;
      if (!city.ready && !test) {
        list.appendChild(this.row(city, t('travel.soon'), null));
        continue;
      }
      const name = pickName(city.name) + (test ? ` ${t('travel.test')}` : '');
      if (isCityUnlocked(g.save.data, city.id, citiesCfg)) {
        list.appendChild(this.row({ ...city, label: name }, t('travel.go', { fare: formatMoney(fareFor(g, M.fare)) }), () => this.go(city)));
      } else {
        const price = cityUnlockPrice(g, city.id);
        list.appendChild(this.row({ ...city, label: name }, t('travel.unlock', { price: formatMoney(price) }), () => this.unlock(city, price), t('travel.locked')));
      }
    }
    this.say(msgKey, msgVars);
  }

  /** One city row: name (+ a small note) and a button (disabled when no action). */
  row(city, buttonText, action, note = '') {
    const row = document.createElement('div');
    row.className = 'travel-row';
    const name = document.createElement('div');
    name.className = 'travel-city';
    name.textContent = city.label || pickName(city.name);
    if (note) {
      const n = document.createElement('small');
      n.textContent = note;
      name.appendChild(n);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'travel-btn';
    b.textContent = buttonText;
    b.disabled = !action;
    if (action) b.addEventListener('click', action);
    row.append(name, b);
    return row;
  }

  unlock(city, price) {
    const g = this.game;
    if (!g.economy.spend(price, `city:unlock:${city.id}`)) {
      this.render('travel.noMoney', { price: formatMoney(price) });
      return;
    }
    const d = g.save.data;
    d.unlockedCities = [...new Set([...(d.unlockedCities || []), city.id])];
    g.save.flush();
    g.events.emit('city:unlocked', { id: city.id, price });
    this.render('travel.unlocked', { city: pickName(city.name) });
  }

  go(city) {
    const g = this.game;
    const blocked = this.hooks.canTravel();
    if (blocked) { this.say(blocked); return; }
    const fare = fareFor(g, this.cfg.modes[this.mode].fare);
    if (!g.economy.spend(fare, `fare:${this.cfg.modes[this.mode].fare}`)) {
      this.say('travel.noMoney', { price: formatMoney(fare) });
      return;
    }
    g.events.emit('ride:paid', { id: this.cfg.modes[this.mode].fare, fare });
    this.close();
    this.hooks.onGo(city.id, this.mode);
  }
}
