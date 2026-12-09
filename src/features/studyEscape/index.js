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
// 2. THE CHOICE (owner 2026-12-09). When he is wanted AND his health is low (at or below the
//    highest data/economy.json → healthQuiz.thresholds, health offer switched on), ONE class gives
//    ONE reward: the card first asks "Get rid of the police, or get your health back?" (keys.yes /
//    keys.heal on desktop), then shows the institutes. The healthQuiz feature does not show its own
//    card while he is wanted: it sends rescue:choice and this card asks instead.
//    The chosen reward travels with class:open { institute, reward: 'escape' | 'heal' }; the
//    healthQuiz feature heals only after a 'heal' class, this feature frees him only after any
//    other class (an 'escape' class, or one he walked into himself).
// 3. THE ESCAPE. A Lesson Check or Quiz Class round played to the end (class:finished) while
//    wanted, with at least minCorrect right answers, sends every police unit, road block, the
//    helicopter and the army away (police:standDown) and no crime adds stars for freeSeconds
//    (wanted:amnesty) — the same "free" as after paying bail. Not after a 'heal' class.
//    Too few right answers: the chase goes on (a toast says so).
// The card's class text is Bangla (CLAUDE.md quiz rule: data/ui.json → questionLanguage).
//
// Events  listens wanted:changed { stars }, health:changed { value, max }, rescue:choice { pct },
//                 class:open { reward }, class:finished { correct }, class:closed,
//                 player:busted, player:died
//         sends   class:open { institute, reward }, police:standDown, wanted:amnesty { seconds },
//                 toast:show { key }

import { tl, numIn, pickName } from '../../ui/i18n.js';
import { esc } from '../../ui/overlay.js';
import { log } from '../../core/debug.js';

let game = null;
let card = null;          // the offer card element (null = not built yet)
let left = 0;             // seconds before an unanswered offer closes by itself
let stars = 0;            // last known wanted level
let health = 1;           // last known health share (0..1)
let mode = 'escape';      // card step: 'choice' (police or health?) | 'escape' | 'heal' (institutes)
let classReward = null;   // reward of the class that is open now ('escape' | 'heal' | null = walked in)
let afterClass = null;    // toast key to show once Class Mode closes ('escape.free' | 'escape.failed')
let offs = [];

const C = () => game.config.get('economy').studyEscape || {};
const HQ = () => game.config.get('economy').healthQuiz || {};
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
/** The health class can be offered too (feature, data and player setting all on). */
const healOn = () => game.config.get('features').healthQuiz !== false && HQ().enabled !== false
  && game.save.data.settings.healthQuiz !== false;
/** Health is low enough for the health class (at or below its highest threshold). */
const lowHealth = () => healOn() && health <= Math.max(...(HQ().thresholds || [0.5]));

function buildCard() {
  card = document.createElement('div');
  card.className = 'escape-offer';
  card.hidden = true;
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-inst], [data-pick], [data-no]');
    if (!b) return;
    if (b.dataset.inst) accept(b.dataset.inst);
    else if (b.dataset.pick) pick(b.dataset.pick);
    else hide();
  });
  game.ui.appendChild(card);
}

function render() {
  const c = C();
  const lang = L();
  const T = (key, vars) => esc(tl(lang, key, vars));
  const pct = numIn(lang, Math.round(health * 100));
  card.classList.toggle('health-offer', mode === 'heal');
  if (mode === 'choice') {
    card.innerHTML = `
      <h3>${T('escape.choiceTitle', { stars: numIn(lang, stars), pct })}</h3>
      <p>${T('escape.choiceText')}</p>
      <div class="escape-row">
        <button type="button" class="escape-go" data-pick="escape">${T('escape.pickEscape')}</button>
        <button type="button" class="escape-go escape-heal" data-pick="heal">${T('escape.pickHeal')}</button>
        <button type="button" class="escape-no" data-no="1">${T('escape.no')}</button>
      </div>
      <small class="escape-keys">${T('escape.choiceKeys', { s: numIn(lang, Math.ceil(left)) })}</small>`;
    return;
  }
  const heal = mode === 'heal';
  card.innerHTML = `
    <h3>${heal ? T('healthQuiz.title', { pct }) : T('escape.title', { stars: numIn(lang, stars) })}</h3>
    <p>${heal ? T('healthQuiz.text', { n: numIn(lang, HQ().minCorrect ?? 1) }) : T('escape.text', { n: numIn(lang, c.minCorrect ?? 1) })}</p>
    <div class="escape-row">
      ${ready().map((id) => `<button type="button" class="escape-go" data-inst="${esc(id)}">${T('escape.go', { place: placeName(id) })}</button>`).join('')}
      <button type="button" class="escape-no" data-no="1">${T('escape.no')}</button>
    </div>
    <small class="escape-keys">${T('escape.keys', { s: numIn(lang, Math.ceil(left)) })}</small>`;
}

/** Show the card. Wanted with low health = the choice first. */
function offer() {
  if (!ready().length) return; // no lessons anywhere yet: nothing to offer
  if (!card) buildCard();
  left = C().offerSeconds ?? 10;
  mode = lowHealth() ? 'choice' : 'escape';
  render();
  card.hidden = false;
  card.classList.remove('show');
  void card.offsetWidth; // restart the slide-in animation for a new star
  card.classList.add('show');
  log.info(`studyEscape: offer at ${stars} star(s)${mode === 'choice' ? `, health ${Math.round(health * 100)}% — choice` : ''}`);
}

/** The player chose what the class is for: 'escape' (lose the police) or 'heal' (health back). */
function pick(what) {
  mode = what === 'heal' ? 'heal' : 'escape';
  const list = ready();
  if (list.length === 1) return accept(list[0]); // one institute: no second question
  left = C().offerSeconds ?? 10;
  render();
}

function hide() {
  if (card) { card.hidden = true; card.classList.remove('show'); }
  left = 0;
}

function accept(institute) {
  const reward = mode === 'heal' ? 'heal' : 'escape';
  hide();
  game.events.emit('class:open', { institute, reward });
}

function onWanted({ stars: s = 0 }) {
  const rose = s > stars;
  stars = s;
  if (s === 0) return hide();
  // The stars went up (first star = the chase starts): offer a class. Not while a menu, Class
  // Mode, the bail / jail screen etc. is open (the game is paused then).
  if (rose && C().enabled !== false && !game.paused) offer();
}

/** healthQuiz: his health fell to a threshold while wanted → ask police or health. */
function onRescueChoice() {
  if (stars <= 0 || C().enabled === false || game.paused) return;
  if (card && !card.hidden && mode !== 'escape') return; // already asking
  offer();
}

function onFinished({ correct = 0 } = {}) {
  if (stars <= 0) return; // not wanted: a normal class
  if (classReward === 'heal') return; // he chose his health: the police stay after him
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
  if (mode === 'choice') {
    if (e.code === k.yes) pick('escape');
    else if (e.code === k.heal) pick('heal');
    else if (e.code === k.no) hide();
    return;
  }
  if (e.code === k.yes) { const first = ready()[0]; if (first) accept(first); }
  else if (e.code === k.no) hide();
}

export default {
  id: 'studyEscape',

  init(g) {
    game = g;
    const h = g.player?.health;
    health = h && h.max > 0 ? h.value / h.max : 1;
    window.addEventListener('keydown', onKey);
    offs = [
      g.events.on('wanted:changed', onWanted),
      g.events.on('health:changed', ({ value = 0, max = 100 } = {}) => { health = max > 0 ? value / max : 1; }),
      g.events.on('rescue:choice', onRescueChoice),
      g.events.on('class:open', ({ reward = null } = {}) => { classReward = reward; }),
      g.events.on('class:finished', onFinished),
      // The toast is shown once Class Mode closes (it would be hidden under the class screen).
      g.events.on('class:closed', () => {
        if (afterClass) g.events.emit('toast:show', { key: afterClass, seconds: 5 });
        afterClass = null;
        classReward = null;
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
      const key = mode === 'choice' ? 'escape.choiceKeys' : 'escape.keys';
      if (k) k.textContent = tl(L(), key, { s: numIn(L(), Math.ceil(left)) });
    }
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    window.removeEventListener('keydown', onKey);
    card?.remove();
    card = null;
    stars = 0;
    classReward = null;
  },
};
