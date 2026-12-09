// Roadmap 3 C7 check — a tool for Claude sessions, not part of the game.
// "Polish + release":
//   travel   the trip screen picks one of data/travel.json → scene.variants (fields, desert, sea,
//            mountains, river, city at night), never the same twice in a row; photos of each
//   maps     every city paints its own map: the big map's title names the city, and no pin on the
//            minimap / big map belongs to another city (labels of other cities' places, pins
//            outside this city's land)
//   posters  a Posters tab as CSV (with a `cities` column) goes through the sheet adapters and the
//            validator: 'all', one city, a list, bad rows skipped; the poster feature shows a
//            poster only in its cities
//   unlock   unlocking a city shows the "new city unlocked" celebration once (Bangla, skippable,
//            the game keeps running), never again for the same city; photos
//   fog      City 3 has a clearer, dry morning hour (data/cities/city3/weather.json → clearHours)
//   perf     draw calls, triangles and frame time at the start and at three busy spots
//            (data/performance.json → spots) of every city on Low / Medium / High; City 2 and
//            City 3 stay below Breaking City in draw calls. Writes a table (--out/perf.md).
// Fails on any console error. The sections live in tools/c7-check/sections.mjs.
//
//   node tools/c7-check.js --three <dir of three@0.170.0> --out <folder> [--only travel,maps,posters,unlock,fog,perf]

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = path.resolve(arg('out', path.join(ROOT, 'shots')));
const only = (arg('only', 'travel,maps,posters,unlock,fog,perf')).split(',');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json', '.svg': 'image/svg+xml', '.csv': 'text/csv' };
const SUB = '/shoumik--breaking--city';
const CITIES = ['breaking', 'city2', 'city3'];

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (!p.startsWith(SUB)) { res.writeHead(404); res.end(); return; }
  p = p.slice(SUB.length) || '/';
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(path.join(ROOT, p), (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
});

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 915, height: 412 } });
  const problems = [];
  const fails = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  const root = `http://localhost:${server.address().port}${SUB}/`;
  const base = `${root}?debug=1&autostart=1`;
  const running = () => page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
  const boot = async (query = '', clear = true) => {
    if (clear) { await page.goto(`${root}?debug=1&sw=0`); await page.evaluate(() => localStorage.clear()); }
    await page.goto(`${base}${query}`);
    await running();
  };
  const section = (name) => only.includes(name);
  page.__outDir = outDir;
  const mods = await import('./c7-check/sections.mjs');
  const ctx = { page, check, shot, boot, running, root, base, outDir, ROOT, CITIES, fs, path, problems };

  try {
    if (section('travel')) await mods.travel(ctx);
    if (section('maps')) await mods.maps(ctx);
    if (section('posters')) await mods.posters(ctx);
    if (section('unlock')) await mods.unlock(ctx);
    if (section('fog')) await mods.fog(ctx);
    if (section('perf')) await mods.perf(ctx);
  } catch (err) {
    check(false, `the check itself crashed: ${err.stack || err.message}`);
  }

  const errors = problems.filter((p) => !/favicon|Failed to load resource.*(404|net::ERR)/i.test(p));
  check(errors.length === 0, `no console errors${errors.length ? `:\n  ${errors.slice(0, 6).join('\n  ')}` : ''}`);
  await browser.close();
  server.close();
  console.log(fails.length ? `\nC7 CHECK FAILED (${fails.length})` : '\nC7 CHECK PASSED');
  process.exit(fails.length ? 1 : 0);
})();
