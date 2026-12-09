// Feature: healthQuiz (owner request 2026-12-03) — "study to heal".
//
// 1. THE OFFER. When Shoumik's health falls to a threshold (data/economy.json → healthQuiz.thresholds,
//    as a share of max health: 0.5 = lost 50 %, 0.25 = lost 75 %), a small card slides in (the game
//    keeps running): "Health 50 %! Take a class and get 100 % back". One button per institute that
//    has lessons with questions opens that institute's Class Mode (class:open — the game pauses
//    there); "No" closes the card; waiting offerSeconds also counts as no. Desktop: keys.yes opens
//    the first institute, keys.no closes it.
//    Each threshold offers once on the way down. It is re-armed when health climbs back above it
//    (health pack, clinic, rest, revive), so the next fall offers again.
// 2. THE HEAL. Finishing a Lesson Check or Quiz Class round (class:finished) that was opened FOR
//    HEALTH (class:open { reward: 'heal' } — from this card or the police card's choice), with at
//    least minCorrect right answers, sets health to 100 % (player:heal { full }).
//    Too few right answers: no heal (a toast says so once Class Mode closes).
//    WANTED (owner 2026-12-09): one class gives ONE reward. While he has wanted stars this card is
//    not shown: rescue:choice asks the studyEscape card to offer the choice "lose the police OR get
//    health back"; a class chosen for the police does not heal.
// 3. THE SETTING. Settings → "Health class offer" On / Off (save.data.settings.healthQuiz, default
//    On). Off = no card; data healthQuiz.enabled:false switches it off for everybody.
// The card's text is Bangla (CLAUDE.md quiz rule: data/ui.json → questionLanguage).
// Card styles: src/ui/studyEscape.css (.escape-offer shared with the police card, .health-offer).
//
// Events  listens health:changed { value, max, delta }, class:open { reward }, class:finished { correct },
//                 class:closed, wanted:changed { stars }, player:died, player:busted, settings:healthQuiz { on }
//         sends   class:open { institute, reward: 'heal' }, player:heal { full }, toast:show { key },
//                 rescue:choice { pct } (wanted: the police card asks police-or-health instead)

import { tl, numIn, pickName } from '../../ui/i18n.js';
import { esc } from '../../ui/overlay.js';
import { log } from '../../core/debug.js';

let game = null;
let card = null;          // the offer card element (null = not built yet)
let left = 0;             // seconds before an unanswered offer closes by itself
let pct = 100;            // health % shown on the card
let fired = new Set();    // thresholds already offered on this way down
let pending = false;      // true while a class opened for health (reward 'heal') is running
let stars = 0;            // last known wanted level (wanted: the police card asks the choice)
let afterClass = null;    // toast key to show once Class Mode closes ('healthQuiz.healed' | 'healthQuiz.failed')
let offs = [];

const C = () => game.config.get('economy').healthQuiz || {};
const L = () => game.config.get('ui').questionLanguage || 'bn';
const on = () => C().enabled !== false && game.save.data.settings.healthQuiz !== false;
/** The police card is there to ask "police or health?" while wanted. */
const escapeOn = () => game.config.get('features').studyEscape !== false
  && game.config.get('economy').studyEscape?.enabled !== false;
const thresholds = () => (C().thresholds || [0.5, 0.25]).slice().sort((a, b) => b - a);
/** Institutes to offer: the configured ones that have at least one active question. */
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
  card.className = 'escape-offer health-offer';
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
  const lang = L();
  const T = (key, vars) => esc(tl(lang, key, vars));
  const k = C().keys || {};
  card.innerHTML = `
    <h3>${T('healthQuiz.title', { pct: numIn(lang, pct) })}</h3>
    <p>${T('healthQuiz.text', { n: numIn(lang, C().minCorrect ?? 1) })}</p>
    <div class="escape-row">
      ${ready().map((id) => `<button type="button" class="escape-go" data-inst="${esc(id)}">${T('escape.go', { place: placeName(id) })}</button>`).join('')}
      <button type="button" class="escape-no" data-no="1">${T('healthQuiz.no')}</button>
    </div>
    <small class="escape-keys">${T('healthQuiz.keys', { yes: (k.yes || '').replace('Key', ''), no: (k.no || '').replace('Key', ''), s: numIn(lang, Math.ceil(left)) })}</small>`;
}

function offer() {
  if (!ready().length) return; // no lessons anywhere yet: nothing to offer
  if (!card) buildCard();
  left = C().offerSeconds ?? 12;
  render();
  // The police card sits in the same spot: move this one below it while both are up.
  const police = document.querySelector('.escape-offer:not(.health-offer):not([hidden])');
  card.classList.toggle('stacked', !!police);
  card.hidden = false;
  card.classList.remove('show');
  void card.offsetWidth; // restart the slide-in animation
  card.classList.add('show');
  log.info(`healthQuiz: offer at ${pct}% health`);
}

function hide() {
  if (card) { card.hidden = true; card.classList.remove('show'); }
  left = 0;
}

function accept(institute) {
  hide();
  game.events.emit('class:open', { institute, reward: 'heal' }); // → pending (class:open listener)
}

/** Mark thresholds at or above the current share as already passed (no offer for them). */
function syncFired(share) {
  fired = new Set(thresholds().filter((t) => share <= t));
}

function onHealth({ value = 0, max = 100, delta = 0 } = {}) {
  const share = max > 0 ? value / max : 1;
  if (delta > 0) {
    // Healed: re-arm the thresholds he climbed back above.
    for (const t of [...fired]) if (share > t) fired.delete(t);
    if (card && !card.hidden && share > Math.max(...thresholds())) hide();
    return;
  }
  if (value <= 0) return hide(); // dead: the wasted screen takes over
  const crossed = thresholds().filter((t) => share <= t && !fired.has(t));
  if (!crossed.length) return;
  crossed.forEach((t) => fired.add(t));
  pct = Math.round(share * 100);
  if (!on() || game.paused || pending) return;
  // Wanted: one class = one reward, so the police card asks "police or health?" instead.
  if (stars > 0 && escapeOn()) { hide(); game.events.emit('rescue:choice', { pct }); return; }
  offer();
}

function onFinished({ correct = 0 } = {}) {
  if (!pending) return; // a normal class, not one from this card
  if (correct >= (C().minCorrect ?? 1)) {
    game.events.emit('player:heal', { full: true });
    afterClass = 'healthQuiz.healed';
    log.info('healthQuiz: class passed — health back to 100%');
  } else {
    afterClass = 'healthQuiz.failed';
  }
}

function onKey(e) {
  if (!card || card.hidden || e.repeat || e.target?.closest?.('input, textarea')) return;
  const k = C().keys || {};
  if (e.code === k.yes) { const first = ready()[0]; if (first) accept(first); }
  else if (e.code === k.no) hide();
}

export default {
  id: 'healthQuiz',

  init(g) {
    game = g;
    const h = g.player?.health;
    syncFired(h && h.max > 0 ? h.value / h.max : 1); // a loaded low health does not offer at once
    window.addEventListener('keydown', onKey);
    offs = [
      g.events.on('health:changed', onHealth),
      g.events.on('class:open', ({ reward = null } = {}) => { pending = reward === 'heal'; }),
      g.events.on('class:finished', onFinished),
      // Wanted now: the police card takes over (it asks police-or-health while health is low).
      g.events.on('wanted:changed', ({ stars: n = 0 } = {}) => {
        if (n > stars && escapeOn()) hide();
        stars = n;
      }),
      // The toast is shown once Class Mode closes (it would be hidden under the class screen).
      g.events.on('class:closed', () => {
        if (afterClass) g.events.emit('toast:show', { key: afterClass, seconds: 5 });
        afterClass = null;
        pending = false;
      }),
      g.events.on('player:busted', hide),
      g.events.on('player:died', hide),
      g.events.on('settings:healthQuiz', ({ on: yes } = {}) => { if (!yes) hide(); }),
    ];
  },

  /** For tools / the console: show the offer now. */
  offer,

  update(dt) {
    if (!card || card.hidden) return;
    const before = Math.ceil(left);
    left -= dt;
    if (left <= 0) return hide(); // no answer = no
    if (Math.ceil(left) !== before) render();
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    window.removeEventListener('keydown', onKey);
    card?.remove();
    card = null;
    fired = new Set();
    pending = false;
    stars = 0;
  },
};
