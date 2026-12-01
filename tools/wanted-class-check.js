// "Do the class, lose the police" check (owner rule 2026-12-01) for Claude sessions (not part of the game).
// Boots the game headless with a fresh save and checks:
//   stars tappable only while wanted, the hint toast, the offer screen in Bangla (Bangla digits),
//   question count = base + perStar × stars, PASS → stars cleared + amnesty + no Taka paid,
//   FAIL → stars stay + retry cooldown (a second tap shows the wait toast, no screen).
// Fails on any console error or a wrong number. Saves screenshots into --out.
//
//   node tools/wanted-class-check.js --three <dir with three@0.170.0> --out shots [--quality low]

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
const bnDigit = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2 });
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
  const shot = (name) => page.screenshot({ path: path.join(outDir, `wanted-class-${name}.png`) });
  const ev = (name, payload = {}) => page.evaluate(([n, p]) => window.BC.events.emit(n, p), [name, payload]);
  const wait = (ms) => page.waitForTimeout(ms);
  const stars = () => page.evaluate(() => document.querySelectorAll('.hud-stars span.on').length);
  const open = () => page.evaluate(() => !document.querySelector('#wanted-class').hidden);
  const cash = () => page.evaluate(() => window.BC.economy.getCash());
  const text = () => page.evaluate(() => document.querySelector('#wanted-class').innerText);
  const onQuestion = () => page.evaluate(() => !!document.querySelector('#wanted-class .class-question'));
  /** Answer the question on screen right (true) or wrong (false), then press Next. */
  const answer = (right) => page.evaluate((r) => {
    const q = document.querySelector('#wanted-class .class-question')?.textContent;
    const real = window.BC.content.get('lessons').flatMap((l) => l.questions).find((x) => x.question === q);
    if (!real) return false;
    const btn = [...document.querySelectorAll('#wanted-class [data-act="answer"]')].find((b) => (b.dataset.id === real.answer) === r);
    btn.click();
    document.querySelector('#wanted-class [data-act="next"]').click();
    return true;
  }, right);
  const answerAll = async (right) => {
    let n = 0;
    while (await onQuestion() && n < 30) { if (!(await answer(right))) break; n++; await wait(100); }
    return n;
  };

  try {
    await page.addInitScript(() => { if (!sessionStorage.getItem('kept')) { localStorage.clear(); sessionStorage.setItem('kept', '1'); } });
    await page.goto(url);
    await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
    const ECO = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/economy.json'), 'utf8'));
    const E = ECO.wantedClass;
    const pool = await page.evaluate(() => window.BC.content.get('lessons').filter((l) => l.active).flatMap((l) => l.questions).length);
    const totalFor = (s) => Math.min(pool, E.questionsBase + E.questionsPerStar * s);
    await wait(800);

    // ---- not wanted: stars are not tappable
    check(!(await page.evaluate(() => document.querySelector('.hud-stars').classList.contains('tappable'))), 'no stars → not tappable');
    await ev('wanted:tapped', { stars: 0 });
    check(!(await open()), 'no stars → no class offer');

    // ---- 2 stars: hint toast + offer
    await ev('wanted:set', { stars: 2 });
    await wait(400);
    check(await stars() === 2, '2 stars on the HUD');
    const toast = await page.evaluate(() => document.querySelector('.hud-toast').textContent);
    check(toast.length > 0, `hint toast shown ("${toast}")`);
    await shot('hud');
    await page.click('.hud-stars');
    await wait(300);
    check(await open(), 'tapping the stars opens the offer');
    check(await page.evaluate(() => window.BC.paused), 'game paused while the offer is open');
    const total2 = totalFor(2);
    const need2 = Math.ceil(total2 * E.passShare - 1e-9);
    const offer = await text();
    check(offer.includes('ক্লাস করো, পুলিশ থেকে মুক্তি পাও') && BN.test(offer), 'offer in Bangla with Bangla digits');
    check(offer.includes(`${bnDigit(total2)}টি প্রশ্নের মধ্যে অন্তত ${bnDigit(need2)}টি`), `offer says ${need2} of ${total2}`);
    await shot('offer');

    // ---- pass: all right
    const cash0 = await cash();
    await page.click('[data-act="wc-start"]');
    await wait(200);
    await shot('question');
    const asked2 = await answerAll(true);
    check(asked2 === total2, `${total2} questions asked for 2 stars (${asked2})`);
    check((await text()).includes('মুক্তি!'), 'result: free');
    await shot('pass');
    await page.click('[data-act="wc-close"]');
    await wait(500);
    check(!(await open()), 'screen closed');
    check(await stars() === 0, 'stars cleared after passing');
    check(await cash() === cash0, 'no Taka paid for the escape class');
    await ev('crime:committed', { type: Object.keys(ECO.wanted.crimes)[0] });
    await wait(200);
    check(await stars() === 0, 'amnesty: a crime right after adds no stars');

    // ---- fail: all wrong
    await ev('wanted:set', { stars: 3 });
    await wait(300);
    check(await stars() === 3, '3 stars');
    await page.click('.hud-stars');
    await wait(200);
    await page.click('[data-act="wc-start"]');
    await wait(150);
    const asked3 = await answerAll(false);
    check(asked3 === totalFor(3), `${totalFor(3)} questions for 3 stars (${asked3})`);
    check((await text()).includes('যথেষ্ট সঠিক উত্তর হয়নি'), 'result: failed');
    await shot('fail');
    await page.click('[data-act="wc-close"]');
    await wait(300);
    check(await stars() === 3, 'stars stay after failing');
    await page.click('.hud-stars');
    await wait(400);
    check(!(await open()), 'cooldown: a second tap does not open the class');
    await shot('cooldown');
  } catch (err) {
    console.log('FAIL exception:', err.message);
    failures++;
  }
  if (problems.length) { console.log('FAIL console errors:\n' + problems.join('\n')); failures++; }
  await browser.close();
  server.close();
  console.log(failures ? `WANTED CLASS CHECK FAILED (${failures})` : 'WANTED CLASS CHECK PASSED');
  process.exit(failures ? 1 : 0);
})();
