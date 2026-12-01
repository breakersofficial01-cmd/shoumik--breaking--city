// "Do the class, lose the police" screens (features/wantedClass) as HTML strings with data-act
// buttons. Like Class Mode and the jail, drawn in ONE fixed language L (Bangla by default —
// CLAUDE.md "Quiz language") with Bangla digits via numIn.

import { tl, numIn } from '../../ui/i18n.js';
import { esc } from '../../ui/overlay.js';

const T = (L, key, vars) => esc(tl(L, key, vars));

export function offerScreen(L, { stars, total, need, retry }) {
  return `
    <h2>🚨 ${T(L, 'wantedClass.title')}</h2>
    <p class="wanted-class-stars">${'★'.repeat(stars)}</p>
    <p class="jail-line">${T(L, 'wantedClass.stars', { stars: numIn(L, stars) })}</p>
    <p class="jail-line jail-big">${T(L, 'wantedClass.offer', { need: numIn(L, need), total: numIn(L, total) })}</p>
    <p class="class-note">${T(L, 'wantedClass.failNote', { seconds: numIn(L, retry) })}</p>
    <button type="button" class="class-big" data-act="wc-start"><b>📘 ${T(L, 'wantedClass.start')}</b></button>
    <button type="button" class="class-quit" data-act="wc-close">${T(L, 'wantedClass.run')}</button>`;
}

export function resultScreen(L, { passed, correct, total, need, retry }) {
  return `
    <h2 class="${passed ? 'wanted-class-pass' : 'wanted-class-fail'}">${passed ? '🔓' : '🚓'} ${T(L, passed ? 'wantedClass.passTitle' : 'wantedClass.failTitle')}</h2>
    <p class="class-score">${T(L, 'class.score', { correct: numIn(L, correct), total: numIn(L, total) })}</p>
    <p class="class-sub">${passed ? T(L, 'wantedClass.passNote') : T(L, 'wantedClass.failResult', { need: numIn(L, need) })}</p>
    ${passed ? '' : `<p class="class-note">${T(L, 'wantedClass.wait', { seconds: numIn(L, retry) })}</p>`}
    <button type="button" class="panel-close" data-act="wc-close">${T(L, 'wantedClass.back')}</button>`;
}

export function noQuestionsScreen(L) {
  return `
    <h2>🚨 ${T(L, 'wantedClass.title')}</h2>
    <p class="class-sub">${T(L, 'wantedClass.noQuestions')}</p>
    <button type="button" class="panel-close" data-act="wc-close">${T(L, 'wantedClass.back')}</button>`;
}
