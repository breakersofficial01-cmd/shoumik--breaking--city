// Mission progress, unlocks and rewards (Roadmap 4 M1). Everything lives in the save:
//
//   save.data.missions = {
//     done:   { <missionId>: timesPassed },
//     lastAt: { <missionId>: ms of the last pass (repeat cooldown) },
//     items:  [ reward item ids already given — each item is given once per player, ever ],
//     titles: [ title ids earned ],
//     story:  { chapter, step }     (story missions, M4)
//     active: runner snapshot while a mission runs (resumes after a reload), else null
//     lastRunPaid: runId of the last paid run — a run is never paid twice
//     unlockedSeen: [ mission ids whose "new mission unlocked" note was shown ]
//   }
//
// STUDY COMES FIRST (CLAUDE.md → Missions): a mission opens when enough lessons are PASSED.
// A lesson is passed when its best Lesson Check reached settings.passMinCorrect right answers;
// every settings.quizRoundsPerLesson finished Quiz Class rounds count as one more.
// Rewards are SMALL Taka (repeats less) plus items money can't buy. All numbers: data/missions.json.
//
// Pure functions over a `game`-like object { save: { data }, economy, events } so
// tools/missions-check.js can test them in Node.

/** Fill in a missing / partial save.data.missions (old saves are migrated by save.js too). */
export function missionSave(data) {
  const m = data.missions && typeof data.missions === 'object' ? data.missions : {};
  data.missions = {
    done: {}, lastAt: {}, items: [], titles: [], story: { chapter: 0, step: 0 }, active: null, lastRunPaid: null, unlockedSeen: [],
    ...m,
  };
  return data.missions;
}

/** How many lessons count as passed (Lesson Check best ≥ passMinCorrect, plus Quiz Class rounds). */
export function lessonsPassed(data, settings) {
  const min = settings.passMinCorrect ?? 2;
  const lessons = Object.values(data.lessons || {}).filter((r) => (r?.best || 0) >= min).length;
  const per = settings.quizRoundsPerLesson ?? 0;
  const rounds = per > 0 ? Math.floor((data.classes?.rounds || 0) / per) : 0;
  return lessons + rounds;
}

/**
 * Can the player start this mission now?
 * @returns {{ state: 'open' } | { state: 'locked', need: number } | { state: 'cooldown', minutes: number } | { state: 'done' }}
 */
export function missionStatus(mission, data, settings, now = Date.now()) {
  const M = missionSave(data);
  const need = (mission.unlock?.lessonsPassed || 0) - lessonsPassed(data, settings);
  if (need > 0) return { state: 'locked', need };
  const times = M.done[mission.id] || 0;
  if (times > 0 && !mission.repeatable) return { state: 'done' };
  const last = M.lastAt[mission.id] || 0;
  const wait = times > 0 ? last + mission.cooldownMin * 60000 - now : 0;
  if (wait > 0) return { state: 'cooldown', minutes: Math.ceil(wait / 60000) };
  return { state: 'open' };
}

/** Give one reward item. Returns true when it was new. */
function giveItem(game, item) {
  const M = missionSave(game.save.data);
  if (M.items.includes(item.id)) return false;
  M.items.push(item.id);
  if (item.kind === 'title') {
    if (!M.titles.includes(item.id)) M.titles.push(item.id);
  } else if (item.kind === 'vehicle') {
    game.events.emit('vehicle:grant', { type: item.type, color: item.color });
  } else if (item.kind === 'outfit') {
    const owned = game.save.data.owned?.outfits;
    if (owned && !owned.includes(item.outfit || item.id)) owned.push(item.outfit || item.id);
    game.events.emit('outfit:owned', { id: item.outfit || item.id });
  } else if (item.kind === 'weapon') {
    game.events.emit('weapon:owned', { id: item.weapon || item.id });
  }
  return true;
}

/**
 * Pay a passed run: Taka (first pass = reward.cash, repeats = repeatCash) and the items not
 * given yet. A runId is paid only once, even if this is called again (a double event, a reload).
 * @returns {{ cash:number, items:object[], first:boolean, paid:boolean }}
 */
export function payReward(game, mission, runId, settings, now = Date.now()) {
  const M = missionSave(game.save.data);
  if (runId && M.lastRunPaid === runId) return { cash: 0, items: [], first: false, paid: false };
  const times = M.done[mission.id] || 0;
  const first = times === 0;
  const R = mission.reward || { cash: 0, items: [] };
  const cash = first ? R.cash : (R.repeatCash ?? Math.round(R.cash * (settings.repeatCashFactor ?? 0.5)));
  M.done[mission.id] = times + 1;
  M.lastAt[mission.id] = now;
  M.lastRunPaid = runId || null;
  M.active = null;
  if (cash > 0) game.economy.addCash(cash, `mission:${mission.id}`);
  const items = (R.items || []).filter((it) => giveItem(game, it));
  return { cash, items, first, paid: true };
}
