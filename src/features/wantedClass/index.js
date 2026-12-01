// Feature: wantedClass (owner rule 2026-12-01) — "do the class and get rid of the police".
//
// While police chase Shoumik (wanted stars > 0) he can tap the stars on the HUD. An offer screen
// opens (game paused, Class-Mode style, Bangla): answer N Lesson Check questions, get enough right
// and the police leave him alone.
//   N    = wantedClass.questionsBase + wantedClass.questionsPerStar × stars   (data/economy.json)
//   pass = at least ceil(N × passShare) right
//   pass → FREE, same as after bail: police:standDown (every unit leaves, army too) and
//          wanted:amnesty { freeSeconds } (clears the stars, no new stars for a while).
//   fail / quit → stars stay; he must wait retrySeconds (game time) before the next try.
// No Taka is paid for these answers (money only comes from Lesson Check / Quiz Class / jail).
//
// Events  listens wanted:tapped { stars } (HUD), wanted:changed { stars }
//         sends   police:standDown, wanted:amnesty { seconds }, toast:show
// Screens: ./screens.js. Quiz engine: src/ui/quiz.js. Shared question screen: src/ui/quizScreens.js.

import { tl, numIn } from '../../ui/i18n.js';
import { createOverlay } from '../../ui/overlay.js';
import { questionScreen, feedbackHtml } from '../../ui/quizScreens.js';
import { QuizRun } from '../../ui/quiz.js';
import { log } from '../../core/debug.js';
import { offerScreen, resultScreen, noQuestionsScreen } from './screens.js';

let game = null;
let ov = null;
let offs = [];
let L = 'bn';
let stars = 0;
let run = null;          // QuizRun while answering
let need = 0;            // right answers needed to pass this run
let cooldown = 0;        // seconds until the next try is allowed
let hinted = false;      // the "tap the stars" toast was shown for this chase
let timer = null;
let deadline = 0;
let afterClose = null;

const C = () => game.config.get('economy').wantedClass;
const lang = () => game.config.get('ui').questionLanguage || 'bn';

/** Every active Lesson Check question (ids made unique per lesson), same pool as the jail. */
const questions = () => game.content.get('lessons').filter((l) => l.active)
  .flatMap((l) => l.questions.map((q) => ({ ...q, id: `${l.id}/${q.id}` })));

const countFor = (n) => C().questionsBase + C().questionsPerStar * n;
const needFor = (total) => Math.max(1, Math.ceil(total * C().passShare - 1e-9));

function show(html) {
  stopTimer();
  ov.panel.innerHTML = html;
  ov.panel.scrollTop = 0;
}

// ---- the offer
function onTapped() {
  if (stars <= 0 || ov.isOpen || game.player?.dead) return;
  if (cooldown > 0) {
    game.events.emit('toast:show', { key: 'wantedClass.wait', vars: { seconds: Math.ceil(cooldown) }, seconds: 2.5 });
    return;
  }
  L = lang();
  afterClose = null;
  ov.open();
  const pool = questions();
  if (!pool.length) return show(noQuestionsScreen(L));
  const total = Math.min(countFor(stars), pool.length);
  show(offerScreen(L, { stars, total, need: needFor(total), retry: C().retrySeconds }));
}

function start() {
  const pool = questions();
  if (!pool.length) return show(noQuestionsScreen(L));
  const d = game.content.getDefaults('lessons');
  run = new QuizRun(pool, { count: countFor(stars), shuffleOptions: d.shuffleOptions, seconds: C().timePerQuestionSec });
  need = needFor(run.total);
  showQuestion();
}

function showQuestion() {
  show(questionScreen(L, { run, title: tl(L, 'wantedClass.title'), streak: null }));
  startTimer(run.seconds);
}

function startTimer(seconds) {
  deadline = performance.now() + seconds * 1000;
  const label = ov.panel.querySelector('[data-timer]');
  const bar = ov.panel.querySelector('[data-timebar]');
  const tick = () => {
    const left = Math.max(0, (deadline - performance.now()) / 1000);
    label.textContent = tl(L, 'class.seconds', { n: numIn(L, Math.ceil(left)) });
    label.classList.toggle('low', left <= 5);
    bar.style.width = `${(left / seconds) * 100}%`;
    if (left <= 0) answer(null);
  };
  tick();
  timer = setInterval(tick, 200);
}

function stopTimer() {
  clearInterval(timer);
  timer = null;
}

function answer(letter) {
  if (!run || run.answered) return;
  stopTimer();
  const cur = run.current;
  const res = run.answer(letter);
  ov.panel.querySelectorAll('.class-option').forEach((b) => {
    b.disabled = true;
    if (b.dataset.id === cur.q.answer) b.classList.add('right');
    else if (b.dataset.id === letter) b.classList.add('wrong');
  });
  const fb = ov.panel.querySelector('[data-feedback]');
  fb.innerHTML = feedbackHtml(L, { cur, chosen: letter, correct: res.correct, extras: [] });
  fb.hidden = false;
  const next = ov.panel.querySelector('[data-act="next"]');
  next.textContent = tl(L, run.index + 1 >= run.total ? 'class.finish' : 'class.next');
  next.hidden = false;
}

function nextQuestion() {
  if (!run) return;
  if (run.next()) return showQuestion();
  finish();
}

function finish() {
  const correct = run.correctCount;
  const total = run.total;
  run = null;
  const passed = correct >= need;
  if (passed) {
    setFree();
    afterClose = () => {
      setFree(); // again on leaving the screen, like the jail: nothing burning keeps a star
      game.events.emit('toast:show', { key: 'wantedClass.freeNow' });
    };
  } else {
    cooldown = C().retrySeconds;
  }
  show(resultScreen(L, { passed, correct, total, need, retry: C().retrySeconds }));
}

/** Gave up in the middle = a failed try (onClose sets the cooldown). */
function quit() {
  ov.close();
}

/** Same as after bail: every unit leaves, the stars go and no crime counts for a while. */
function setFree() {
  game.events.emit('police:standDown', {});
  game.events.emit('wanted:amnesty', { seconds: C().freeSeconds || 0 });
}

function onClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  switch (el.dataset.act) {
    case 'wc-start': return start();
    case 'answer': return answer(el.dataset.id);
    case 'next': return nextQuestion();
    case 'quit': return quit();
    case 'wc-close': return ov.close();
    default:
  }
}

function onWanted({ stars: n = 0 }) {
  const before = stars;
  stars = n;
  if (n === 0) { hinted = false; return; }
  if (before === 0 && !hinted && C().hintToast) {
    hinted = true;
    game.events.emit('toast:show', { key: 'wantedClass.hint', seconds: 4 });
  }
}

export default {
  id: 'wantedClass',

  init(g) {
    game = g;
    ov = createOverlay(g, {
      id: 'wanted-class', reason: 'wantedClass', className: 'class-mode jail-mode',
      onClose: () => {
        stopTimer();
        if (run) { run = null; cooldown = C().retrySeconds; } // quit / Escape mid-way = a failed try
        const fn = afterClose; afterClose = null; fn?.();
      },
    });
    ov.panel.addEventListener('click', onClick);
    offs = [
      g.events.on('wanted:tapped', onTapped),
      g.events.on('wanted:changed', onWanted),
    ];
    log.info('wantedClass ready');
  },

  // Game time only: the cooldown does not run while the game is paused (menus, other screens).
  update(dt) {
    if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    stopTimer();
    ov?.dispose();
    ov = null;
    run = null;
  },
};
