// Feature: studyEscape (owner request 2026-12-02) — "study to escape the police".
//
// 1. THE OFFER. When a chase starts (first wanted star) and again every time the stars go up,
//    a small card slides in (the game keeps running): "Police are after you! Take a class…".
//    One button per institute (data/economy.json → studyEscape.institutes; only those that
//    have lessons with questions) opens that
//    institute's Class Mode (class:open — the game pauses there), "No" closes the card.
//    Waiting offerSeconds also counts as no. Desktop: keys.yes opens the first institute,
//    keys.no closes it (the mouse is locked while playing, so the card needs keys too).
//    Stars that fade and rise again offer again: every rise is a new offer.
// 2. THE ESCAPE. Any Lesson Check or Quiz Class round played to the end (class:finished) while
//    wanted, with at least minCorrect right answers, sends every police unit, road block, the
//    helicopter and the army away (police:standDown) and no crime adds stars for freeSeconds
//    (wanted:amnesty) — the same "free" as after paying bail. It works also when he walked into a
//    classroom himself. Too few right answers: the chase goes on (a toast says so).
// The card's class text is Bangla (CLAUDE.md quiz rule: data/ui.json → questionLanguage).
//
// Events  listens wanted:changed { stars }, class:finished { correct }, class:closed,
//                 player:busted, player:died
//         sends   class:open { institute }, police:standDown, wanted:amnesty { seconds },
//                 toast:show { key }

import { tl, numIn, pickName } from '../../ui/i18n.js';
import { esc } from '../../ui/overlay.js';
import { log } from '../../core/debug.js';

let game = null;
let card = null;          // the offer card element (null = not built yet)
let left = 0;             // seconds before an unanswered offer closes by itself
let stars = 0;            // last known wanted level
let afterClass = null;    // toast key to show once Class Mode closes ('escape.free' | 'escape.failed')
let offs = [];

const C = () => game.config.get('economy').studyEscape || {};
const L = () => game.config.get('ui').questionLanguage || 'bn';
/** Institutes to offer: the configured ones that have at least one active question (an
 *  institute without lessons yet would open an empty Class Mode). */
const ready = () => {
  const lessons = game.content.get('lessons').filter((l) => l.active && l.questions?.length);
  return (C().institutes || []).filter((id) => lessons.some((l) => l.institute === id));
};
const placeName = (id) => {
  const p = game.content.get('places').find((x) => x.id === id);
  return p ? (p.name[L()] ?? pickName(p.name)) : id;
};

function buildCard() {
  card = document.createElement('div');
  card.className = 'escape-offer';
  card.hidden = true;
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-inst], [data-no]');
    if (!b) return;
    if (b.dataset.inst) accept(b.dataset.inst);
    else hide();
  });
  game.ui.appendChild(card);
}

function render() {
  const c = C();
  const lang = L();
  const T = (key, vars) => esc(tl(lang, key, vars));
  card.innerHTML = `
    <h3>${T('escape.title', { stars: numIn(lang, stars) })}</h3>
    <p>${T('escape.text', { n: numIn(lang, c.minCorrect ?? 1) })}</p>
    <div class="escape-row">
      ${ready().map((id) => `<button type="button" class="escape-go" data-inst="${esc(id)}">${T('escape.go', { place: placeName(id) })}</button>`).join('')}
      <button type="button" class="escape-no" data-no="1">${T('escape.no')}</button>
    </div>
    <small class="escape-keys">${T('escape.keys', { s: numIn(lang, Math.ceil(left)) })}</small>`;
}

function offer() {
  if (!ready().length) return; // no lessons anywhere yet: nothing to offer
  if (!card) buildCard();
  left = C().offerSeconds ?? 10;
  render();
  card.hidden = false;
  card.classList.remove('show');
  void card.offsetWidth; // restart the slide-in animation for a new star
  card.classList.add('show');
  log.info(`studyEscape: offer at ${stars} star(s)`);
}

function hide() {
  if (card) { card.hidden = true; card.classList.remove('show'); }
  left = 0;
}

function accept(institute) {
  hide();
  game.events.emit('class:open', { institute });
}

function onWanted({ stars: s = 0 }) {
  const rose = s > stars;
  stars = s;
  if (s === 0) return hide();
  // The stars went up (first star = the chase starts): offer a class. Not while a menu, Class
  // Mode, the bail / jail screen etc. is open (the game is paused then).
  if (rose && C().enabled !== false && !game.paused) offer();
}

function onFinished({ correct = 0 } = {}) {
  if (stars <= 0) return; // not wanted: a normal class
  if (correct >= (C().minCorrect ?? 1)) {
    game.events.emit('police:standDown', {});
    game.events.emit('wanted:amnesty', { seconds: C().freeSeconds ?? 0 });
    afterClass = 'escape.free';
    log.info('studyEscape: class passed while wanted — the police leave');
  } else {
    afterClass = 'escape.failed';
  }
}

function onKey(e) {
  if (!card || card.hidden || e.repeat || e.target?.closest?.('input, textarea')) return;
  const k = C().keys || {};
  if (e.code === k.yes) { const first = ready()[0]; if (first) accept(first); }
  else if (e.code === k.no) hide();
}

export default {
  id: 'studyEscape',

  init(g) {
    game = g;
    window.addEventListener('keydown', onKey);
    offs = [
      g.events.on('wanted:changed', onWanted),
      g.events.on('class:finished', onFinished),
      // The toast is shown once Class Mode closes (it would be hidden under the class screen).
      g.events.on('class:closed', () => {
        if (afterClass) g.events.emit('toast:show', { key: afterClass, seconds: 5 });
        afterClass = null;
      }),
      g.events.on('player:busted', hide),
      g.events.on('player:died', hide),
    ];
  },

  /** For tools / the console: show the offer now. */
  offer,

  update(dt) {
    if (!card || card.hidden) return;
    const before = Math.ceil(left);
    left -= dt;
    if (left <= 0) return hide(); // no answer = no
    if (Math.ceil(left) !== before) {
      const k = card.querySelector('.escape-keys');
      if (k) k.textContent = tl(L(), 'escape.keys', { s: numIn(L(), Math.ceil(left)) });
    }
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    window.removeEventListener('keydown', onKey);
    card?.remove();
    card = null;
    stars = 0;
  },
};
