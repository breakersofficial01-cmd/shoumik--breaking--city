// Mission screens (Roadmap 4 M1), all text from data/strings.json + the mission row's own
// { en, bn } fields, in the game language (Bangla by default, the Bangla font via --font-ui,
// Bangla digits for the timer and Taka). Styles: src/ui/missions.css.
//
//   bar      objective line + timer + quit button (bottom centre, above the HUD prompt)
//   brief    the card shown in a start ring: title, story, reward, Start / Not now (or "study
//            first" / cooldown). It does NOT pause the game: missions are always optional.
//   result   "MISSION PASSED / FAILED" screen (an overlay: pauses), Try again / OK
//
// It only builds DOM and calls the handlers given by index.js; no game rules here.

import { createOverlay, esc } from '../../ui/overlay.js';
import { t, pickName, getLanguage, numIn, moneyIn } from '../../ui/i18n.js';

/** Seconds → "m:ss" in the game language's digits (Bangla digits in Bangla). */
export function clock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return getLanguage() === 'en' ? text : text.replace(/[0-9]/g, (d) => numIn('bn', Number(d)));
}

export const money = (n) => moneyIn(getLanguage(), n);
export const num = (n) => numIn(getLanguage(), n);

export function createMissionUI(game, { onStart, onLater, onStudy, onQuit, onRetry, onCloseResult, onAction }) {
  const bar = document.createElement('div');
  bar.className = 'mission-bar';
  bar.hidden = true;
  bar.innerHTML = '<span class="mission-title"></span><span class="mission-obj"></span><span class="mission-timer" hidden></span><button type="button" class="mission-act" hidden>📷</button><button type="button" class="mission-quit">✕</button>';
  bar.querySelector('.mission-quit').addEventListener('click', () => onQuit());
  // M2: the step's own button (📷 for a photo step); pointerdown so a tap works while steering.
  bar.querySelector('.mission-act').addEventListener('pointerdown', (e) => { e.preventDefault(); onAction?.(); });
  game.ui.appendChild(bar);

  const brief = document.createElement('div');
  brief.className = 'mission-brief';
  brief.hidden = true;
  brief.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    ({ start: onStart, later: onLater, study: onStudy })[b.dataset.act]?.();
  });
  game.ui.appendChild(brief);

  const result = createOverlay(game, { id: 'mission-result', reason: 'missionResult', className: 'mission-result', onClose: () => onCloseResult() });
  result.panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'retry') {
      // Close without the onClose handler (that one forgets the failed mission).
      result.root.hidden = true;
      game.setPaused('missionResult', false);
      onRetry();
    } else result.close();
  });

  let lastObj = '';
  let lastTimer = '';
  let briefFor = null;

  return {
    bar,
    brief,
    result,
    get briefFor() { return briefFor; },

    /**
     * Objective line: `obj` = { key, vars, warn? } or { text: { en, bn } }; timer = seconds or null;
     * action = 'photo' shows the 📷 button.
     */
    showBar(mission, obj, timer, warnSec, action = null) {
      bar.hidden = false;
      bar.classList.toggle('warn', !!obj?.warn);
      const act = bar.querySelector('.mission-act');
      if (act.hidden !== !action) { act.hidden = !action; act.title = action ? t(`mission.action.${action}`) : ''; }
      const objText = obj ? (obj.text ? pickName(obj.text) : t(obj.key, obj.vars)) : '';
      const title = pickName(mission.title);
      const key = `${title}|${objText}`;
      if (key !== lastObj) {
        lastObj = key;
        bar.querySelector('.mission-title').textContent = title;
        bar.querySelector('.mission-obj').textContent = objText;
        bar.querySelector('.mission-quit').title = t('mission.quit');
        bar.querySelector('.mission-quit').setAttribute('aria-label', t('mission.quit'));
      }
      const tEl = bar.querySelector('.mission-timer');
      const tText = timer == null ? '' : `⏱ ${clock(timer)}`;
      if (tText !== lastTimer) {
        lastTimer = tText;
        tEl.hidden = timer == null;
        tEl.textContent = tText;
      }
      tEl.classList.toggle('warn', timer != null && timer <= warnSec);
    },
    hideBar() {
      bar.hidden = true;
      lastObj = '';
      lastTimer = '';
      bar.querySelector('.mission-timer').hidden = true; // else a stale ⏱ stays for a mission with no clock
    },

    /** The start card for `mission` with its status ({ state, need?, minutes? }). */
    showBrief(mission, status) {
      briefFor = mission.id;
      const R = mission.reward;
      const items = (R.items || []).map((it) => `<span class="mission-item">${esc(t('mission.brief.rewardItem', { item: pickName(it.name) }))}</span>`).join(' ');
      let body;
      if (status.state === 'open') {
        body = `<p class="mission-reward">${esc(t('mission.brief.reward', { cash: money(R.cash) }))} ${items}</p>
          <div class="mission-row"><button type="button" class="mission-go" data-act="start">${esc(t('mission.brief.start'))}</button>
          <button type="button" class="mission-no" data-act="later">${esc(t('mission.brief.later'))}</button></div>
          <small class="mission-keys">${esc(t('mission.brief.keys'))}</small>`;
      } else if (status.state === 'locked') {
        body = `<p class="mission-lock">${esc(t('mission.brief.locked', { need: num(status.need) }))}</p>
          <div class="mission-row"><button type="button" class="mission-go" data-act="study">${esc(t('mission.brief.study'))}</button>
          <button type="button" class="mission-no" data-act="later">${esc(t('mission.brief.ok'))}</button></div>`;
      } else {
        const msg = status.state === 'cooldown' ? t('mission.brief.cooldown', { minutes: num(status.minutes) }) : t('mission.brief.done');
        body = `<p class="mission-lock">${esc(msg)}</p><div class="mission-row"><button type="button" class="mission-no" data-act="later">${esc(t('mission.brief.ok'))}</button></div>`;
      }
      brief.dataset.state = status.state;
      brief.innerHTML = `<small class="mission-kicker">${esc(t(mission.kind === 'story' ? 'mission.brief.kickerStory' : 'mission.brief.kicker'))}</small>
        <h3>${esc(pickName(mission.title))}</h3>
        <p class="mission-story">${esc(pickName(mission.brief))}</p>${body}`;
      brief.hidden = false;
    },
    hideBrief() { brief.hidden = true; briefFor = null; },

    /** Result screen. passed: { passed: true, cash, items, first } ; failed: { reason }. */
    showResult(mission, outcome) {
      const P = result.panel;
      if (outcome.passed) {
        const lines = [];
        if (outcome.cash > 0) lines.push(`<p class="mission-cash">${esc(t('mission.result.cash', { cash: money(outcome.cash) }))}</p>`);
        if (!outcome.first) lines.push(`<p class="mission-note">${esc(t('mission.result.repeat'))}</p>`);
        for (const it of outcome.items || []) {
          lines.push(`<p class="mission-new">${esc(t(it.kind === 'title' ? 'mission.result.title' : 'mission.result.item', { item: pickName(it.name) }))}</p>`);
        }
        P.innerHTML = `<div class="mission-banner passed">${esc(t('mission.result.passed'))}</div>
          <h3>${esc(pickName(mission.title))}</h3>${lines.join('')}
          <div class="mission-row"><button type="button" class="mission-go" data-act="close">${esc(t('mission.result.close'))}</button></div>`;
      } else {
        P.innerHTML = `<div class="mission-banner failed">${esc(t('mission.result.failed'))}</div>
          <h3>${esc(pickName(mission.title))}</h3>
          <p class="mission-reason">${esc(t(`mission.fail.${outcome.reason}`))}</p>
          <div class="mission-row"><button type="button" class="mission-go" data-act="retry">${esc(t('mission.result.retry'))}</button>
          <button type="button" class="mission-no" data-act="close">${esc(t('mission.result.close'))}</button></div>`;
      }
      result.root.dataset.outcome = outcome.passed ? 'passed' : 'failed';
      result.open();
    },

    dispose() {
      bar.remove();
      brief.remove();
      result.dispose();
    },
  };
}
