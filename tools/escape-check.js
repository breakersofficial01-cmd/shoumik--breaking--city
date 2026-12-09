// Study-escape check (owner request 2026-12-02) for Claude sessions (not part of the game).
// Boots the game headless with a fresh save and checks: the first wanted star offers a class,
// "No" / timeout / key N close the offer, every new star offers again, key Y / a tap opens
// Class Mode, finishing with 0 right answers keeps the chase, finishing with right answers sends
// the police away (stars 0, no new stars for freeSeconds). Fails on any console error.
//
//   node tools/escape-check.js --three <dir with three@0.170.0> --out shots [--quality low]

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
  const shot = (name) => page.screenshot({ path: path.join(outDir, `escape-${name}.png`) });
  const ev = (name, payload = {}) => page.evaluate(([n, p]) => window.BC.events.emit(n, p), [name, payload]);
  const wait = (ms) => page.waitForTimeout(ms);
  const stars = () => page.evaluate(() => document.querySelectorAll('.hud-stars .on, .hud-stars span.lit').length);
  const cardShown = () => page.evaluate(() => { const c = document.querySelector('.escape-offer'); return !!c && !c.hidden; });
  const cardTitle = () => page.evaluate(() => document.querySelector('.escape-offer h3')?.textContent || '');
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
    await page.evaluate(() => { window.__stars = 0; window.BC.events.on('wanted:changed', (e) => { window.__stars = e.stars; }); });
    const curStars = () => page.evaluate(() => window.__stars);

    // 1. first star → offer
    await ev('wanted:set', { stars: 1 });
    await wait(300);
    check(await cardShown(), 'first star shows the class offer');
    check(/১/.test(await cardTitle()), `offer title has Bangla star count: ${await cardTitle()}`);
    const instCount = await page.evaluate(() => document.querySelectorAll('.escape-offer [data-inst]').length);
    const expectInst = await page.evaluate(() => {
      const ls = window.BC.content.get('lessons').filter((l) => l.active && l.questions.length);
      return window.BC.config.get('economy').studyEscape.institutes.filter((id) => ls.some((l) => l.institute === id)).length;
    });
    check(instCount === expectInst && instCount > 0, `one button per institute with lessons (${instCount})`);
    await shot('offer-1star');

    // 2. deny → card closes, still wanted
    await page.click('.escape-offer [data-no]');
    await wait(200);
    check(!(await cardShown()), '"No" closes the offer');
    check(await page.evaluate(() => !window.BC.paused), 'game is not paused after saying no');

    // 3. second star → offered again
    await ev('wanted:set', { stars: 2 });
    await wait(300);
    check(await cardShown(), 'second star offers again');
    check(/২/.test(await cardTitle()), 'title shows ২ stars');

    // 4. timeout = no
    const secs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/economy.json'), 'utf8')).studyEscape.offerSeconds;
    // Game time (slower than real time on a slow headless renderer): wait up to 4x.
    await page.waitForFunction(() => document.querySelector('.escape-offer')?.hidden, null, { timeout: secs * 4000 }).catch(() => {});
    check(!(await cardShown()), `unanswered offer closes after ${secs} s`);

    // 5. third star, desktop key N closes, key Y accepts
    await ev('wanted:set', { stars: 3 });
    await wait(300);
    await page.keyboard.press('KeyN');
    await wait(150);
    check(!(await cardShown()), 'key N closes the offer');
    await ev('wanted:set', { stars: 4 });
    await wait(300);
    check(await cardShown(), 'fourth star offers again');
    await page.keyboard.press('KeyY');
    await wait(400);
    check(await page.evaluate(() => !document.querySelector('#class-mode').hidden), 'key Y opens Class Mode');
    check(await page.evaluate(() => window.BC.paused), 'game is paused in Class Mode');

    // 6. finish with 0 right → still wanted
    await playQuiz(0);
    await page.keyboard.press('Escape');
    await wait(500);
    const policeBefore = await police();
    check((await curStars()) === 4, `still 4 stars after 0 right answers (${await curStars()})`);
    const toast1 = await page.evaluate(() => document.querySelector('.hud-toast')?.textContent || '');
    check(/সঠিক উত্তর হয়নি|Not enough/.test(toast1), `failed toast: ${toast1}`);

    // 7. tap an institute button, finish with right answers → police leave, stars 0, amnesty
    await ev('wanted:set', { stars: 5 });
    await wait(400);
    check(await cardShown(), 'fifth star offers again');
    await shot('offer-5star');
    await page.click('.escape-offer [data-inst="breaking-biology"]');
    await wait(400);
    check(await page.evaluate(() => !document.querySelector('#class-mode').hidden), 'tapping Breaking Biology opens Class Mode');
    await playQuiz(3);
    await shot('class-result');
    await page.keyboard.press('Escape');
    await wait(600);
    check((await curStars()) === 0, `stars are 0 after passing the class (${await curStars()})`);
    await wait(2500);
    const policeAfter = await police();
    console.log(`   police units: ${policeBefore} before → ${policeAfter} 2.5 s after the class`);
    const toast2 = await page.evaluate(() => document.querySelector('.hud-toast')?.textContent || '');
    check(/পুলিশ তোমাকে ছেড়ে|left you alone/.test(toast2), `free toast: ${toast2}`);
    await shot('free');
    // amnesty: a crime adds no stars
    await ev('crime:committed', { type: 'killPolice' });
    await wait(300);
    check((await curStars()) === 0, 'no new stars during the free time');
    check(!(await cardShown()), 'no offer during the free time');

    // 8. OWNER RULE 2026-12-09: wanted AND low health → ONE class = ONE reward. The card asks
    //    "police or health?" and only the chosen one is given.
    const hp = () => page.evaluate(() => { const h = window.BC.player.health; return h.value / h.max; });
    const pickAndPlay = async (what) => {
      await page.click(`.escape-offer [data-pick="${what}"]`);
      await wait(300);
      if (await page.evaluate(() => document.querySelector('#class-mode').hidden)) {
        await page.click('.escape-offer [data-inst]'); // two institutes: the second question
        await wait(400);
      }
      check(await page.evaluate(() => !document.querySelector('#class-mode').hidden), `choosing ${what} opens Class Mode`);
      await playQuiz(3);
      await page.keyboard.press('Escape');
      await wait(600);
    };
    const hurtTo = async (share) => {
      await page.evaluate((k) => { const h = window.BC.player.health; window.BC.events.emit('player:damage', { amount: h.value - h.max * k }); }, share);
      await wait(400);
    };
    await ev('wanted:set', { stars: 1 });
    await wait(300);
    await hurtTo(0.4);
    check(await page.evaluate(() => !!document.querySelector('.escape-offer:not([hidden]) [data-pick="heal"]')), 'wanted + low health: the card asks police or health');
    check(await page.evaluate(() => !document.querySelector('.health-offer:not([hidden])')), 'no second health card at the same time');
    await shot('choice');
    await pickAndPlay('heal');
    check((await hp()) > 0.99, `chose health: health back to 100% (${(await hp()).toFixed(2)})`);
    check((await curStars()) === 1, `chose health: the police are still after him (${await curStars()})`);
    await hurtTo(0.4);
    check(await page.evaluate(() => !!document.querySelector('.escape-offer:not([hidden]) [data-pick="escape"]')), 'health falls again while wanted: the choice again');
    await pickAndPlay('escape');
    check((await curStars()) === 0, `chose police: stars 0 (${await curStars()})`);
    check((await hp()) < 0.5, `chose police: health NOT restored (${(await hp()).toFixed(2)})`);

    // 9. not wanted: a class does nothing special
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
