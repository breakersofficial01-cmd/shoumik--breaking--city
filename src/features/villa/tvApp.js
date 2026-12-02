// The villa TV's YouTube app (owner-approved 2026-12-01): a smart-TV style screen that sits
// EXACTLY over the 3D TV picture while Shoumik watches (the feature passes the TV's on-screen
// rectangle every frame), so it feels like watching TV inside the game.
//
//   home     tabs = data/villa.json → tv.rows (Breaking School / Breaking Biology uploads and
//            Shorts, Popular Shorts in Bangladesh, the owner's playlists, trending + categories)
//            and a grid of video cards (tall cards for Shorts)
//   player   YouTube's own embedded player (youtube-nocookie.com) filling the TV picture;
//            on a Shorts tab ▲ / ▼ (or the arrow keys) flip to the previous / next Short
// Owner 2026-12-02: NO search — players only browse the tabs the game offers.
//   remote   a bar under the TV: Power (stop watching), Home, Back, Full screen
//
// It never pays Taka and never tracks anything; the video plays in YouTube's player.
// DOM only; styles in src/ui/villa.css. Strings: data/strings.json → tv.*.

import { t, pickName } from '../../ui/i18n.js';
import { YouTubeClient } from './youtube.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ERR_KEY = { quota: 'tv.err.quota', offline: 'tv.err.offline', key: 'tv.err.key' };

export class TvApp {
  /**
   * @param {object} game  @param {object} cfg data/villa.json → tv
   * @param {{onPower:()=>void}} hooks
   */
  constructor(game, cfg, hooks) {
    this.game = game;
    this.cfg = cfg;
    this.hooks = hooks;
    this.yt = new YouTubeClient(cfg);
    this.view = 'home';         // 'home' | 'player'
    this.rowId = cfg.rows[0]?.id || null;
    this.index = -1;            // position of the playing video in this.items (Shorts: ▲ / ▼)
    this.items = [];
    this.next = null;
    this.loading = false;
    this.error = null;
    this.playing = null;        // video card being played
    this.history = [];          // views to go Back to
    this.full = false;
    this.ticket = 0;            // drops answers of requests that were overtaken

    const root = document.createElement('div');
    root.className = 'villa-tv';
    root.hidden = true;
    root.innerHTML = `
      <div class="tv-screen" data-ref="screen">
        <div class="tv-ui" data-ref="ui"></div>
        <div class="tv-player" data-ref="player" hidden></div>
      </div>
      <div class="tv-remote" data-ref="remote"></div>`;
    this.root = root;
    this.ref = Object.fromEntries([...root.querySelectorAll('[data-ref]')].map((el) => [el.dataset.ref, el]));
    root.addEventListener('click', (e) => this.onClick(e));
    // Keep game controls (drag-to-look, buttons under the TV) from seeing touches on the TV.
    for (const type of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) root.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    this.onKey = (e) => {
      if (this.root.hidden) return;
      if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); this.back(); }
      else if (this.playing?.short && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); this.flip(e.key === 'ArrowDown' ? 1 : -1); }
    };
    window.addEventListener('keydown', this.onKey);
    game.ui.appendChild(root);
  }

  get isOpen() { return !this.root.hidden; }

  open() {
    this.root.hidden = false;
    document.exitPointerLock?.();
    this.full = false;
    this.root.classList.remove('full');
    this.history = [];
    this.showHome(this.rowId);
  }

  close() {
    this.stopVideo();
    this.root.hidden = true;
  }

  /** Put the TV picture at this on-screen rectangle (CSS pixels of the game area). */
  setRect(r) {
    if (!r) return;
    const s = this.ref.screen.style;
    s.left = `${r.left}px`;
    s.top = `${r.top}px`;
    s.width = `${r.width}px`;
    s.height = `${r.height}px`;
    this.ref.remote.style.top = `${Math.min(window.innerHeight - 56, r.top + r.height + 10)}px`;
  }

  // ---- views

  go(view) {
    if (this.view !== view || view === 'player') this.history.push({ view: this.view, rowId: this.rowId });
    this.view = view;
  }

  showHome(rowId) {
    this.stopVideo();
    if (this.view !== 'home') this.go('home');
    this.view = 'home';
    this.rowId = rowId || this.cfg.rows[0]?.id;
    this.load(() => this.yt.row(this.cfg.rows.find((r) => r.id === this.rowId)));
  }

  play(item) {
    if (this.view !== 'player') this.go('player');
    this.view = 'player';
    this.playing = item;
    this.index = this.items.indexOf(item);
    const box = this.ref.player;
    box.hidden = false;
    box.innerHTML = `<iframe src="${esc(this.yt.embedUrl(item.id))}" title="${esc(item.title)}"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen
      referrerpolicy="strict-origin-when-cross-origin"></iframe>
      <button type="button" class="tv-back-btn" data-act="back">◀ ${esc(t('tv.back'))}</button>
      ${item.short ? `<div class="tv-flip">
        <button type="button" data-act="prev" aria-label="${esc(t('tv.prevShort'))}" ${this.index > 0 ? '' : 'disabled'}>▲</button>
        <button type="button" data-act="next" aria-label="${esc(t('tv.nextShort'))}" ${this.index >= 0 && this.index < this.items.length - 1 ? '' : 'disabled'}>▼</button>
      </div>` : ''}`;
    this.ref.ui.hidden = true;
    this.game.events.emit('tv:playing', { id: item.id, on: true });
    this.renderRemote();
  }

  /** Shorts: the previous (-1) / next (+1) Short of the list, like swiping. */
  flip(dir) {
    const i = this.index + dir;
    if (!this.playing?.short || i < 0 || i >= this.items.length) return;
    const item = this.items[i];
    this.stopVideo();
    this.play(item); // still the 'player' view: no new step for Back
  }

  stopVideo() {
    if (!this.playing) return;
    this.ref.player.innerHTML = '';
    this.ref.player.hidden = true;
    this.ref.ui.hidden = false;
    this.game.events.emit('tv:playing', { id: this.playing.id, on: false });
    this.playing = null;
  }

  back() {
    const prev = this.history.pop();
    if (!prev) { this.hooks.onPower(); return; }
    this.stopVideo();
    this.view = prev.view;
    const same = prev.rowId === this.rowId && this.items.length;
    this.rowId = prev.rowId;
    if (same) this.render(); // back from a video: the list is still here (no new request)
    else this.load(() => this.yt.row(this.cfg.rows.find((r) => r.id === this.rowId)));
  }

  /** Run a request for the current list; `more` = append the next page. */
  async load(fetcher, more = false) {
    const ticket = ++this.ticket;
    this.loading = true;
    this.error = null;
    if (!more) { this.items = []; this.next = null; }
    this.render();
    try {
      const page = await fetcher();
      if (ticket !== this.ticket) return;
      this.items = more ? this.items.concat(page.items) : page.items;
      this.next = page.next;
    } catch (err) {
      if (ticket !== this.ticket) return;
      this.error = err.code || 'http';
    }
    this.loading = false;
    this.render();
  }

  loadMore() {
    if (!this.next || this.loading) return;
    const token = this.next;
    this.load(() => this.yt.row(this.cfg.rows.find((r) => r.id === this.rowId), token), true);
  }

  // ---- drawing

  render() {
    if (this.view === 'player') return;
    const tabs = this.cfg.rows.map((r) => `<button type="button" class="tv-tab${this.view === 'home' && r.id === this.rowId ? ' on' : ''}" data-row="${esc(r.id)}">${esc(pickName(r.name))}</button>`).join('');
    let body;
    if (this.error) {
      body = `<div class="tv-msg">${esc(t(ERR_KEY[this.error] || 'tv.err.other'))}</div>`;
    } else if (!this.items.length && this.loading) {
      body = `<div class="tv-msg">${esc(t('tv.loading'))}</div>`;
    } else if (!this.items.length) {
      body = `<div class="tv-msg">${esc(t('tv.nothing'))}</div>`;
    } else {
      const shorts = this.items[0]?.short;
      body = `<div class="tv-grid${shorts ? ' shorts' : ''}">${this.items.map((v, i) => `
        <button type="button" class="tv-card" data-i="${i}">
          <img src="${esc(v.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">
          <span class="tv-title">${esc(v.title)}</span>
          <span class="tv-channel">${esc(v.channel)}</span>
        </button>`).join('')}</div>
        ${this.next ? `<button type="button" class="tv-more" data-act="more">${esc(t(this.loading ? 'tv.loading' : 'tv.more'))}</button>` : ''}`;
    }
    const row = this.cfg.rows.find((r) => r.id === this.rowId);
    this.ref.ui.innerHTML = `
      <div class="tv-top">
        <span class="tv-brand">▶ ${esc(t('tv.brand'))}</span>
        ${row?.note ? `<span class="tv-note">${esc(pickName(row.note))}</span>` : ''}
      </div>
      <div class="tv-tabs">${tabs}</div>
      <div class="tv-body">${body}</div>`;
    this.renderRemote();
  }

  renderRemote() {
    const b = (act, icon, key) => `<button type="button" data-act="${act}" aria-label="${esc(t(key))}"><span>${icon}</span><small>${esc(t(key))}</small></button>`;
    this.ref.remote.innerHTML = b('power', '⏻', 'tv.power') + b('home', '🏠', 'tv.home') + b('back', '◀', 'tv.back') + b('full', this.full ? '🗗' : '⛶', this.full ? 'tv.small' : 'tv.full');
  }

  onClick(e) {
    const el = e.target.closest('button');
    if (!el) return;
    const act = el.dataset.act;
    if (el.dataset.row) return this.showHome(el.dataset.row);
    if (el.dataset.i != null) { const v = this.items[+el.dataset.i]; if (v) this.play(v); return; }
    if (act === 'more') return this.loadMore();
    if (act === 'back') return this.back();
    if (act === 'next' || act === 'prev') return this.flip(act === 'next' ? 1 : -1);
    if (act === 'home') { this.history = []; return this.showHome(this.rowId); }
    if (act === 'power') return this.hooks.onPower();
    if (act === 'full') {
      this.full = !this.full;
      this.root.classList.toggle('full', this.full);
      this.renderRemote();
    }
  }

  dispose() {
    this.stopVideo();
    window.removeEventListener('keydown', this.onKey);
    this.root.remove();
  }
}
