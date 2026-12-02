// Night-light photo tool for Claude sessions (not part of the game).
// Boots the game at night and photographs, at street level (where the player stands):
// a normal street, Breaking Biology, Bengali Heritage, Breaking School and an MRT station
// (in front and up on the platform). Used to check that night light is soft, not glaring.
//
//   node tools/night-shots.js --three <dir of three@0.170.0> --out <folder> [--quality high] [--hour 22] [--only breaking-biology]
//
// Prints console errors (exit code 1 on errors).

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = arg('out', path.join(ROOT, 'shots'));
const quality = arg('quality', 'high');
const hour = arg('hour', '22');
const only = arg('only', '').split(',').filter(Boolean);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json' };
const SUB = '/shoumik--breaking--city';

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
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } });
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
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=${hour}`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
  await page.evaluate(() => { document.getElementById('ui').style.display = 'none'; const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; });

  // Targets: [id, x, z, camera angle, distance, camera height, look height]
  const targets = await page.evaluate(() => {
    const lm = window.BC.world.landmarks;
    const list = [];
    const p = window.BC.player.position;
    list.push({ id: 'street', x: p.x, z: p.z, angle: 0.4, dist: 9, lift: 3, look: 1.5 });
    for (const s of lm.sites) {
      if (!['breaking-biology', 'bengali-heritage', 'breaking-school'].includes(s.id)) continue;
      list.push({ id: s.id, x: s.cx, z: s.cz, angle: s.angle, dist: 55, lift: 4, look: 5 });
      list.push({ id: `${s.id}-near`, x: s.cx, z: s.cz, angle: s.angle, dist: 32, lift: 2.4, look: 3 });
    }
    const st = lm.viaducts.flatMap((v) => v.stations)[0];
    if (st) {
      list.push({ id: 'metro-front', x: st.x, z: st.z, angle: st.heading + Math.PI / 2, dist: 26, lift: 2.5, look: 6 });
      list.push({ id: 'metro-under', x: st.x, z: st.z, angle: st.heading + Math.PI / 2, dist: 3, lift: 2.0, look: 3, aim: 'side' });
      list.push({ id: 'metro-platform', x: st.x, z: st.z, angle: st.heading, dist: 14, lift: (st.y || 10) + 2, look: (st.y || 10) + 1.5 });
    }
    return list;
  });
  console.log('targets:', targets.map((t) => t.id).join(', '));

  for (const t of targets) {
    if (only.length && !only.some((o) => t.id.startsWith(o))) continue;
    await page.evaluate(({ t }) => { const BC = window.BC; BC.setPaused('shots', false); BC.player.position.x = t.x; BC.player.position.z = t.z; }, { t });
    await page.waitForTimeout(1500);
    await page.evaluate(async ({ t }) => {
      const BC = window.BC;
      BC.setPaused('shots', true);
      const cx = t.x + Math.sin(t.angle) * t.dist, cz = t.z + Math.cos(t.angle) * t.dist;
      await BC.world.buildAround(t.x, t.z);
      BC.world.update(0, { x: t.x, z: t.z });
      BC.camera.position.set(cx, t.lift, cz);
      if (t.aim === 'side') BC.camera.lookAt(cx + Math.cos(t.angle) * 20, t.look, cz - Math.sin(t.angle) * 20);
      else BC.camera.lookAt(t.x, t.look, t.z);
      BC.world.sky.update(BC.camera);
      BC.graphics.update(0, { x: t.x, z: t.z });
      BC.graphics.render(0);
    }, { t });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(outDir, `${t.id}.png`) });
  }
  if (problems.length) console.log('CONSOLE ERRORS:\n' + problems.join('\n'));
  await browser.close();
  server.close();
  process.exit(problems.length ? 1 : 0);
})();
