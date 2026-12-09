// Roadmap 3 C1 check (Claude sessions, not part of the game): cities as data + the save.
//
//   node tools/city-check.js [--three <dir>]
//
// 1. An old (version 5) save is migrated: same cash and home, city = breaking.
// 2. The normal game loads Breaking City with the shared data files.
// 3. A test "city2" whose world.json has another seed (served by this tool only, nothing is
//    written to data/) loads through ?city=city2: its file replaces data/world.json, and
//    Breaking City's home / position are parked in save.cities.breaking.
// 4. ?city=breaking brings the parked home back.
// 5. A player cannot open a locked city with ?city= (resolveStartCity without allowLocked).
// Fails on any console error. --three: a local three@0.170.0 folder when the CDN is blocked.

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
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };
const SUB = '/shoumik--breaking--city';
// The current save version (src/core/save.js → SAVE_VERSION), so this check does not go stale.
const SAVE_VERSION = Number(/SAVE_VERSION = (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/core/save.js'), 'utf8'))[1]);
const SAVE_KEY = 'breakingCity.save.01700000000'; // the test account of ?autostart=1 (data/accounts.json)

// The test city: Breaking City's world with another seed.
const world = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/world.json'), 'utf8'));
const testWorld = { ...world, seed: world.seed + 7 };
const cities = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/cities.json'), 'utf8'));
// C5: the real City 2 has its own files; this check swaps them for just the test world.json.
const testCities = { ...cities, cities: cities.cities.map((c) => (c.id === 'city2' ? { ...c, files: ['world'], patches: [], content: [] } : c)) };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (!p.startsWith(SUB)) { res.writeHead(404); res.end('outside sub-path'); return; }
  p = p.slice(SUB.length) || '/';
  if (p.endsWith('/')) p += 'index.html';
  const json = (obj) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (p === '/data/cities.json') return json(testCities);
  if (p === '/data/cities/city2/world.json') return json(testWorld);
  fs.readFile(path.join(ROOT, p), (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  await new Promise((r) => server.listen(0, r));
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
  const open = async (query) => {
    await page.goto(`${base}?debug=1&autostart=1${query}`);
    await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
  };
  const state = () => page.evaluate(async () => {
    const { save } = await import('./src/core/save.js');
    save.flush();
    const d = save.data;
    return { version: d.version, city: d.city, cash: d.cash, home: d.home, cities: d.cities, unlocked: d.unlockedCities,
      cityId: window.BC.cityId, worldCity: window.BC.world.cityId, seed: window.BC.config.get('world').seed };
  });

  try {
    // 1) A version-5 save from before cities.
    await page.goto(`${base}?debug=1`);
    const home = { id: 'old-dhaka-mess', x: 12, z: 34, heading: 0 };
    await page.evaluate(([key, h]) => {
      localStorage.clear();
      localStorage.setItem(key, JSON.stringify({ version: 5, createdAt: 1, updatedAt: 1, cash: 4321, home: h, garage: null, player: null,
        settings: {}, owned: { vehicles: [], homes: ['old-dhaka-mess'], weapons: [], outfits: [] }, flags: { ageOk: true } }));
    }, [SAVE_KEY, home]);
    await open('');
    let s = await state();
    check(s.version === SAVE_VERSION, `old save migrated to version ${s.version}`);
    check(s.city === 'breaking' && s.cityId === 'breaking' && s.worldCity === 'breaking', `plays Breaking City (save ${s.city}, game ${s.cityId}, world ${s.worldCity})`);
    check(s.cash === 4321 && s.home?.id === home.id, `cash ${s.cash} and home ${s.home?.id} kept`);
    check(s.seed === world.seed, `shared world.json used (seed ${s.seed})`);

    // 3) The test city.
    await open('&city=city2');
    s = await state();
    check(s.cityId === 'city2' && s.city === 'city2', `?city=city2 loads city2 (game ${s.cityId}, save ${s.city})`);
    check(s.seed === testWorld.seed, `city2's own world.json replaced the shared one (seed ${s.seed})`);
    check(s.home === null, 'no home in a city never visited');
    check(s.cities?.breaking?.home?.id === home.id, 'Breaking City home parked in save.cities.breaking');
    check(s.cash === 4321, 'cash travels with Shoumik');

    // 4) Back home.
    await open('&city=breaking');
    s = await state();
    check(s.cityId === 'breaking' && s.home?.id === home.id, `back in Breaking City with the home (${s.home?.id})`);
    check(!s.cities?.breaking && !!s.cities?.city2, 'city2 state parked, breaking state restored');

    // 5) Players cannot open a locked city.
    const locked = await page.evaluate(async () => {
      const { resolveStartCity } = await import('./src/core/city.js');
      const cfg = window.BC.config.get('cities');
      const a = resolveStartCity(cfg, { city: 'breaking', unlockedCities: [], cities: {} }, { requested: 'city3' });
      const b = resolveStartCity(cfg, { city: 'breaking', unlockedCities: ['city3'], cities: {} }, { requested: 'city3' });
      return { a, b };
    });
    check(locked.a === 'breaking', `locked city3 refused (${locked.a})`);
    check(locked.b === 'city3', `unlocked city3 allowed (${locked.b})`);

    // Prices: economy defaults (or the Products tab) are there.
    const prices = await page.evaluate(async () => {
      const { cityUnlockPrice } = await import('./src/core/city.js');
      return { city2: cityUnlockPrice(window.BC, 'city2'), city3: cityUnlockPrice(window.BC, 'city3') };
    });
    check(prices.city2 > 0 && prices.city3 > 0, `unlock prices city2 ৳${prices.city2}, city3 ৳${prices.city3}`);
    await page.evaluate(() => localStorage.clear());
  } catch (err) {
    ok = false;
    console.log('FAIL:', err.message);
  }
  if (problems.length) { ok = false; console.log('FAIL: console errors:\n' + problems.join('\n')); }
  await browser.close();
  server.close();
  console.log(ok ? 'CITY CHECK PASSED' : 'CITY CHECK FAILED');
  process.exit(ok ? 0 : 1);
})();
