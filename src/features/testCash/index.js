// Feature: testCash (owner tool, 2026-12-01). Lets the owner give the signed-in player money to
// test the shops, without editing the Google Sheet (an open game overwrites sheet edits).
//
// Use:  https://…/shoumik--breaking--city/?testcash=1000000&key=<secret key>
//   - SETS the cash of whoever is signed in to the amount (not adds), once, then removes the
//     two words from the address so a reload does not repeat it.
//   - Works only when SHA-256(key) equals data/testing.json → testCash.keyHash (the key itself is
//     never in the code) and testCash.enabled is true; amount is capped at testCash.maxAmount.
//   - The new cash is saved at once, so the normal sync sends it to the Players tab.
//   - save.data.stats.testCashUsed counts how often it was used on this account.
//
// Sends: toast:show

import { log } from '../../core/debug.js';

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Take ?testcash and ?key out of the address bar (keeps every other word, e.g. ?debug=1). */
function cleanUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('testcash');
  url.searchParams.delete('key');
  history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
}

export default {
  id: 'testCash',

  async init(game) {
    const params = new URLSearchParams(location.search);
    if (!params.has('testcash')) return;
    const cfg = game.config.get('testing')?.testCash || {};
    const amount = Math.round(Number(params.get('testcash')));
    const key = params.get('key') || '';
    cleanUrl();
    if (!cfg.enabled || !cfg.keyHash) return;
    if (await sha256(key) !== cfg.keyHash) { log.warn('testCash: wrong key'); return; }
    if (!Number.isFinite(amount) || amount < 0) { log.warn('testCash: bad amount'); return; }
    const target = Math.min(amount, cfg.maxAmount || amount);
    const delta = target - game.save.data.cash;
    if (delta !== 0) game.economy.addCash(delta, 'testCash');
    const stats = game.save.data.stats || (game.save.data.stats = {});
    stats.testCashUsed = (stats.testCashUsed || 0) + 1;
    game.save.flush();
    game.events.emit('toast:show', { key: 'testCash.done', vars: { amount: target.toLocaleString('en-IN') }, seconds: 5 });
    log.info('testCash: cash set to', target);
  },

  update() {},
  dispose() {},
};
