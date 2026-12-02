// The wardrobe in Shoumik's home (Roadmap 2 S11): a small panel listing every outfit he can wear
// (free ones + the ones bought in a clothes shop); tapping one sends outfit:set { id } (the player
// feature answers outfit:changed). The game pauses while it is open (createOverlay).

import { createOverlay, esc } from '../../ui/overlay.js';
import { t, pickName } from '../../ui/i18n.js';

export class Wardrobe {
  constructor(game) {
    this.game = game;
    this.ov = createOverlay(game, { id: 'wardrobe-panel', reason: 'wardrobe', className: 'shop-panel' });
    this.ov.panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-outfit]');
      if (b) { game.events.emit('outfit:set', { id: b.dataset.outfit }); this.render(); return; }
      if (e.target.closest('.panel-close')) this.ov.close();
    });
  }

  get isOpen() { return this.ov.isOpen; }

  render() {
    const g = this.game;
    const list = g.config.get('outfits').outfits.filter((o) => o.unlocked === true || g.save.data.owned.outfits.includes(o.id));
    const wearing = g.player?.outfit;
    this.ov.panel.innerHTML = `
      <h2>🚪 ${esc(t('interior.wardrobeTitle'))}</h2>
      <div class="shop-list">
        ${list.map((o) => `
          <div class="shop-item">
            <span class="shop-name"><i class="wardrobe-swatch" style="background:${esc(o.colors?.top || '#888')}"></i> ${esc(pickName(o.name))}</span>
            ${o.id === wearing ? `<span class="shop-owned">✓ ${esc(t('shop.wearing'))}</span>` : `<button type="button" class="shop-use" data-outfit="${esc(o.id)}">${esc(t('shop.wear'))}</button>`}
          </div>`).join('')}
      </div>
      <p class="panel-note">${esc(t('interior.wardrobeNote'))}</p>
      <button type="button" class="panel-close">${esc(t('shop.close'))}</button>`;
  }

  open() {
    this.render();
    this.ov.open();
  }

  dispose() { this.ov.dispose(); }
}
