// Health-class check (owner request 2026-12-03) for Claude sessions (not part of the game).
// Boots the game headless with a fresh save and checks: falling to 50 % and to 25 % health offers a
// class once each, "No" / key X close it, healing re-arms the offer, key T / a tap opens Class Mode,
// 0 right answers = no heal, a class not opened from the card does not heal, passing = 100 % health,
// the Settings switch turns the offer off and on. Fails on any console error.
//
//   node tools/health-quiz-check.js --three <dir with three@0.170.0> --out shots [--quality low]

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = path.resolve(arg('out', 'shots'));
const quality = arg('quality', 'low');
fs.mkdirSync(outDir, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' };
const SUB = '/shoumik--breaking--city';
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (!p.startsWith(SUB)) { res.writeHead(404); res.end(); return; }
  p = p.slice(SUB.length) || '/';
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(path.join(ROOT, p), (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
});

let failures = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const BN = /[০-৯]/;

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 915, height: 412 } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      return fs.existsSync(file) ? route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) }) : route.fulfill({ status: 404 });
    });
  }
  const url = `http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}`;
  const boot = async () => {
    await page.goto(url);
    await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
  };
  const shot = (name) => page.screenshot({ path: path.join(outDir, `health-quiz-${name}.png`) });
  const ev = (name, payload = {}) => page.evaluate(([n, p]) => window.BC.events.emit(n, p), [name, payload]);
  const wait = (ms) => page.waitForTimeout(ms);
  const stars = () => page.evaluate(() => document.querySelectorAll('.hud-stars .on, .hud-stars span.lit').length);
  const cardShown = () => page.evaluate(() => { const c = document.querySelector('.health-offer'); return !!c && !c.hidden; });
  const cardTitle = () => page.evaluate(() => document.querySelector('.health-offer h3')?.textContent || '');
  const hp = () => page.evaluate(() => window.BC.player.health.value);
  const police = () => page.evaluate(() => {
    const d = window.BC.debugPolice;
    return d.officers().filter((o) => o.state !== 'dead').length + d.cars().length + (d.heli() ? 1 : 0);
  });
  /** Play the open Quiz Class round to the end; `right` = how many answers are right. */
  const playQuiz = async (right) => {
    await page.click('[data-act="quiz"]');
    for (let i = 0; i < 50; i++) {
      const done = await page.evaluate((good) => {
        const q = document.querySelector('.class-question')?.textContent;
        if (!q) return 'none';
        const all = window.BC.content.get('lessons').flatMap((l) => l.questions);
        const real = all.find((x) => x.question === q);
        const opts = [...document.querySelectorAll('.class-option')];
        const pick = good ? opts.find((b) => b.dataset.id === real.answer) : opts.find((b) => b.dataset.id !== real.answer);
        pick.click();
        return 'ok';
      }, i < right);
      if (done === 'none') break;
      await wait(60);
      await page.click('[data-act="next"]');
      await wait(60);
      if (await page.evaluate(() => !document.querySelector('.class-question'))) break;
    }
  };

  try {
    await page.addInitScript(() => { if (!sessionStorage.getItem('kept')) { localStorage.clear(); sessionStorage.setItem('kept', '1'); } });
    await boot();
    const hurtTo = (v) => page.evaluate((target) => {
      const h = window.BC.player.health;
      window.BC.events.emit('player:damage', { amount: h.value - target });
    }, v);
    await page.evaluate(() => { window.__toasts = []; window.BC.events.on('toast:show', (e) => window.__toasts.push(e.key)); });
    const lastToast = () => page.evaluate(() => window.__toasts[window.__toasts.length - 1] || '');
    check((await hp()) === 100, `starts with full health (${await hp()})`);

    // 1. health above 50 %: no offer
    await hurtTo(60);
    await wait(200);
    check(!(await cardShown()), 'no offer at 60 %');

    // 2. falls to 50 % → offer, Bangla percent
    await hurtTo(50);
    await wait(300);
    check(await cardShown(), 'offer at 50 % health');
    check(/৫০/.test(await cardTitle()), `title shows ৫০%: ${await cardTitle()}`);
    check(await page.evaluate(() => document.querySelectorAll('.health-offer [data-inst]').length > 0), 'institute buttons shown');
    check(await page.evaluate(() => !window.BC.paused), 'game keeps running while the card is up');
    await shot('offer-50');

    // 3. "No" closes; more damage above 25 % does not offer again
    await page.click('.health-offer [data-no]');
    await wait(200);
    check(!(await cardShown()), '"No" closes the offer');
    await hurtTo(40);
    await wait(200);
    check(!(await cardShown()), 'no second offer at 40 % (50 % already offered)');

    // 4. falls to 25 % → offer again; key X closes
    await hurtTo(25);
    await wait(300);
    check(await cardShown(), 'offer at 25 % health (lost 75 %)');
    check(/২৫/.test(await cardTitle()), `title shows ২৫%: ${await cardTitle()}`);
    await page.keyboard.press('KeyX');
    await wait(200);
    check(!(await cardShown()), 'key X closes the offer');

    // 5. heal above 50 % re-arms; fall again → offer; finish with 0 right → no heal
    await page.evaluate(() => window.BC.events.emit('player:heal', { full: true }));
    await hurtTo(45);
    await wait(300);
    check(await cardShown(), 'offer again after healing and falling again');
    await page.keyboard.press('KeyT');
    await wait(400);
    check(await page.evaluate(() => !document.querySelector('#class-mode').hidden), 'key T opens Class Mode');
    await playQuiz(0);
    await page.keyboard.press('Escape');
    await wait(500);
    check((await hp()) === 45, `health unchanged after 0 right answers (${await hp()})`);
    check((await lastToast()) === 'healthQuiz.failed', `failed toast: ${await lastToast()}`);

    // 6. a normal class (not from the card) does not heal
    await page.evaluate(() => window.BC.events.emit('class:open', { institute: 'breaking-biology' }));
    await wait(400);
    await playQuiz(3);
    await page.keyboard.press('Escape');
    await wait(500);
    check((await hp()) === 45, `a class not from the card does not heal (${await hp()})`);

    // 7. fall to 25 % → tap an institute, pass → 100 %
    await hurtTo(20);
    await wait(300);
    check(await cardShown(), 'offer at 20 %');
    await page.click('.health-offer [data-inst]');
    await wait(400);
    await playQuiz(3);
    await shot('class-result');
    await page.keyboard.press('Escape');
    await wait(600);
    check((await hp()) === 100, `health is 100 after passing (${await hp()})`);
    check((await lastToast()) === 'healthQuiz.healed', `healed toast: ${await lastToast()}`);
    await shot('healed');

    // 8. Settings Off → no offer; On again → offer
    await page.click('#settings-button');
    await wait(200);
    await page.click('[data-hquiz="off"]');
    check(await page.evaluate(() => window.BC.save.data.settings.healthQuiz === false), 'setting saved as Off');
    await shot('settings');
    await page.click('#settings-panel .panel-close');
    await wait(200);
    await hurtTo(40);
    await wait(300);
    check(!(await cardShown()), 'no offer while the setting is Off');
    await page.evaluate(() => window.BC.events.emit('player:heal', { full: true }));
    await page.click('#settings-button');
    await wait(200);
    await page.click('[data-hquiz="on"]');
    await page.click('#settings-panel .panel-close');
    await wait(200);
    await hurtTo(50);
    await wait(300);
    check(await cardShown(), 'offer again after switching the setting On');

    check(problems.length === 0, `no console errors ${problems.slice(0, 3).join(' | ')}`);
  } catch (err) {
    console.error(err);
    failures++;
  } finally {
    await browser.close();
    server.close();
    console.log(failures ? `\n${failures} FAILED` : '\nALL OK');
    process.exit(failures ? 1 : 0);
  }
})();
