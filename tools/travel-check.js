// Roadmap 3 C2 check (Claude sessions, not part of the game): travel between cities.
//
//   node tools/travel-check.js [--three <dir>] [--out <folder for screenshots>]
//
// 1. All travel counters are placed (the airport one after the airport is built); a photo of each.
// 2. The menu (?debug=1 shows the cities that are not built yet as "(test)"): unlocking city2
//    costs its price; with wanted stars "Go" is refused.
// 3. A plane trip to city2: the trip screen shows while city2 loads, then Shoumik stands at the
//    airport counter of city2 with the fare paid.
// 4. A car trip back from the toll plaza: he arrives driving the same kind of car.
// 5. Photos of the trip screen for every mode (train, ship, helicopter too).
// 6. Roadmap 3 C6: City 3 (White Mountain City). From City 2 the menu unlocks city3 for its price
//    and a plane goes there; then trips city3 → City 2, City 2 → Breaking City, Breaking City →
//    city3 and city3 → Breaking City, each arriving at the right counter of the city it goes to.
// Fails on any console error. city2 = Shoumik City (Roadmap 3 C5, its own data in data/cities/city2/),
// city3 = White Mountain City (Roadmap 3 C6, data/cities/city3/).

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const threeDir = arg('three', null);
const outDir = arg('out', null);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const SUB = '/shoumik--breaking--city';

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (!p.startsWith(SUB)) { res.writeHead(404); res.end('outside sub-path'); return; }
  p = p.slice(SUB.length) || '/';
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(path.join(ROOT, p), (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  await new Promise((r) => server.listen(0, r));
  if (outDir) fs.mkdirSync(outDir, { recursive: true });
  const base = `http://localhost:${server.address().port}${SUB}/`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 915, height: 412 } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  let ok = true;
  const check = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) ok = false; };
  const shot = async (name) => { if (outDir) await page.screenshot({ path: path.join(outDir, `${name}.png`) }); };
  const running = () => page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  const saveData = () => page.evaluate(async () => (await import('./src/core/save.js')).save.data);
  const tripPhoto = async (name) => {
    // The trip screen shows during boot; take its photo a little after it appears.
    await page.waitForSelector('#travel-scene', { timeout: 60000 });
    await page.waitForTimeout(2500);
    await shot(name);
  };

  try {
    await page.goto(`${base}?debug=1`);
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${base}?debug=1&autostart=1`);
    await running();

    // 1) Counters.
    await page.evaluate(async () => { await window.BC.airport.build('airport'); await window.BC.travel.place(); });
    const counters = await page.evaluate(() => window.BC.travel.counters.map((c) => ({ id: c.def.id, mode: c.def.mode, pose: c.pose && { x: c.pose.x, y: c.pose.y, z: c.pose.z, heading: c.pose.heading, deck: c.pose.deck } })));
    for (const c of counters) check(!!c.pose, `counter ${c.id} (${c.mode}) placed${c.pose ? ` at ${Math.round(c.pose.x)}, ${Math.round(c.pose.z)}` : ''}`);
    for (const c of counters) {
      if (!c.pose) continue;
      await page.evaluate((p) => {
        const B = window.BC;
        // Stand 7 m in front of the counter, facing it.
        const h = p.heading + Math.PI;
        B.events.emit('player:teleport', { x: p.x + Math.sin(p.heading) * 7, z: p.z + Math.cos(p.heading) * 7, heading: h, deck: p.deck });
      }, c.pose);
      await page.waitForTimeout(1500);
      await shot(`counter-${c.id}`);
    }

    // 2) The menu.
    await page.evaluate(() => { window.BC.economy.addCash(100000 - window.BC.economy.getCash()); window.BC.travel.open('plane'); });
    const rows = await page.$$eval('#travel-menu .travel-row', (els) => els.map((e) => e.textContent));
    check(rows.length === 2, `menu lists the 2 other cities (${rows.join(' | ')})`);
    await shot('menu-locked');
    await page.click('#travel-menu .travel-row:nth-child(1) .travel-btn');
    let d = await saveData();
    check(d.unlockedCities.includes('city2') && d.cash === 85000, `city2 unlocked for ৳15,000 (cash ${d.cash})`);
    await page.evaluate(() => window.BC.events.emit('wanted:set', { stars: 2 }));
    await page.waitForTimeout(300);
    await page.click('#travel-menu .travel-row:nth-child(1) .travel-btn');
    const msg = await page.$eval('#travel-menu .travel-msg', (e) => e.textContent);
    check(/wanted|ওয়ান্টেড/i.test(msg), `no trip while wanted ("${msg}")`);
    await page.evaluate(() => window.BC.events.emit('wanted:set', { stars: 0 }));
    await page.waitForTimeout(300);
    await shot('menu-unlocked');

    // 3) Plane trip.
    await page.click('#travel-menu .travel-row:nth-child(1) .travel-btn');
    await tripPhoto('trip-plane');
    await running();
    d = await saveData();
    const at = await page.evaluate(() => {
      const B = window.BC; const p = B.player.position;
      const c = B.travel.counters.find((x) => x.def.mode === 'plane');
      return { city: B.cityId, d: c?.pose ? Math.hypot(c.pose.x - p.x, c.pose.z - p.z) : -1 };
    });
    check(at.city === 'city2' && d.city === 'city2' && !d.travel, `arrived in city2 (save city ${d.city}, trip cleared ${!d.travel})`);
    check(at.d >= 0 && at.d < 6, `standing at the airport counter (${at.d.toFixed(1)} m)`);
    check(d.cash === 85000 - 1200, `flight fare paid (cash ${d.cash})`);
    await page.waitForTimeout(1500);
    await shot('arrived-plane');

    // 4) Car trip from the toll plaza back to Breaking City.
    await page.evaluate(() => {
      const B = window.BC;
      const c = B.travel.counters.find((x) => x.def.mode === 'car');
      B.events.emit('player:teleport', { x: c.pose.x, z: c.pose.z, heading: c.pose.heading });
      B.events.emit('vehicle:arrive', { type: 'sedan', color: '#c0392b', x: c.pose.x, z: c.pose.z, heading: c.pose.heading });
    });
    await page.waitForSelector('#travel-menu:not([hidden])', { timeout: 15000 });
    await shot('toll-menu');
    await page.click('#travel-menu .travel-row:nth-child(1) .travel-btn');
    await tripPhoto('trip-car');
    await running();
    const car = await page.evaluate(() => ({ city: window.BC.cityId, mode: window.BC.player.mode, type: window.BC.player.vehicle?.type }));
    check(car.city === 'breaking' && car.mode === 'vehicle' && car.type === 'sedan', `arrived in Breaking City driving a ${car.type} (${car.mode})`);
    await page.waitForTimeout(1500);
    await shot('arrived-car');

    // 5) Trip screens of the other modes (a trip written straight into the save, then a reload).
    for (const mode of ['train', 'ship', 'heli']) {
      await page.evaluate(async (m) => {
        const { save } = await import('./src/core/save.js');
        const { startTrip } = await import('./src/core/trip.js');
        startTrip(save, { from: window.BC.cityId, to: window.BC.cityId === 'breaking' ? 'city2' : 'breaking', mode: m }, 0.1);
      }, mode);
      await tripPhoto(`trip-${mode}`);
      await running();
      const r = await page.evaluate((m) => {
        const B = window.BC; const p = B.player.position;
        const c = B.travel.counters.find((x) => x.def.mode === m);
        return { d: c?.pose ? Math.hypot(c.pose.x - p.x, c.pose.z - p.z) : -1, y: p.y, cy: c?.pose?.y };
      }, mode);
      check(r.d >= 0 && r.d < 6, `${mode}: arrived at the ${mode} counter (${r.d.toFixed(1)} m, height ${r.y?.toFixed(1)} / ${r.cy?.toFixed(1)})`);
      await page.waitForTimeout(1200);
      await shot(`arrived-${mode}`);
    }

    // 6) City 3: unlock and fly there from City 2 through the menu, then trips there and back.
    const here = await page.evaluate(() => window.BC.cityId);
    check(here === 'city2', `step 6 starts in City 2 (${here})`);
    await page.evaluate(() => { window.BC.economy.addCash(100000 - window.BC.economy.getCash()); window.BC.travel.open('plane'); });
    const rows3 = await page.$$eval('#travel-menu .travel-row', (els) => els.map((e) => e.textContent));
    const i3 = rows3.findIndex((t) => /হোয়াইট|White Mountain/.test(t));
    check(rows3.length === 2 && i3 >= 0, `City 2's menu lists Breaking City and City 3 (${rows3.join(' | ')})`);
    await page.click(`#travel-menu .travel-row:nth-child(${i3 + 1}) .travel-btn`);
    d = await saveData();
    check(d.unlockedCities.includes('city3') && d.cash === 100000 - 25000, `city3 unlocked for ৳25,000 (cash ${d.cash})`);
    await page.click(`#travel-menu .travel-row:nth-child(${i3 + 1}) .travel-btn`);
    await tripPhoto('trip-plane-city3');
    await running();
    const arrive = (m) => page.evaluate((m) => {
      const B = window.BC; const p = B.player.position;
      const c = B.travel.counters.find((x) => x.def.mode === m);
      return { city: B.cityId, d: c?.pose ? Math.hypot(c.pose.x - p.x, c.pose.z - p.z) : -1 };
    }, m);
    let a3 = await arrive('plane');
    check(a3.city === 'city3' && a3.d >= 0 && a3.d < 6, `plane City 2 → City 3: at the airport counter (${a3.city}, ${a3.d.toFixed(1)} m)`);
    await page.waitForTimeout(1500);
    await shot('arrived-city3-plane');
    for (const [from, to, mode] of [['city3', 'city2', 'ship'], ['city2', 'breaking', 'train'], ['breaking', 'city3', 'heli'], ['city3', 'breaking', 'train']]) {
      await page.evaluate(async ({ from, to, mode }) => {
        const { save } = await import('./src/core/save.js');
        const { startTrip } = await import('./src/core/trip.js');
        startTrip(save, { from, to, mode }, 0.1);
      }, { from, to, mode });
      await tripPhoto(`trip-${from}-${to}`);
      await running();
      a3 = await arrive(mode);
      check(a3.city === to && a3.d >= 0 && a3.d < 6, `${mode} ${from} → ${to}: at the ${mode} counter (${a3.city}, ${a3.d.toFixed(1)} m)`);
      await page.waitForTimeout(1200);
      await shot(`arrived-${to}-${mode}`);
    }
    await page.evaluate(() => localStorage.clear());
  } catch (err) {
    ok = false;
    console.log('FAIL:', err.message);
  }
  if (problems.length) { ok = false; console.log('FAIL: console errors:\n' + problems.join('\n')); }
  await browser.close();
  server.close();
  console.log(ok ? 'TRAVEL CHECK PASSED' : 'TRAVEL CHECK FAILED');
  process.exit(ok ? 0 : 1);
})();
