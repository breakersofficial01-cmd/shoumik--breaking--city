// Aiming check (2026-12-03) for Claude sessions (not part of the game).
// Boots the game headless with a fresh save and checks the crosshair aiming (src/features/weapons/aiming.js):
//   phone: crosshair + নিশানা button with a gun, hip view to the right; tap নিশানা = aiming view
//   (camera closer, zoomed); sniper: scope ring, 4× then 8× with জুম, first-person view; a shot through
//   the scope damages a VEHICLE (not a person); a shot at a WALL hits the wall; the crosshair opens up
//   while firing; leaving aim / putting the gun away gives the normal view back; no console errors.
// Saves screenshots into --out.
//
//   node tools/aim-check.js --three <dir with three@0.170.0> --out shots [--quality low]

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
  const url = `http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&touch=1&quality=${quality}`;
  const shot = (name) => page.screenshot({ path: path.join(outDir, `aim-${name}.png`) });
  const wait = (ms) => page.waitForTimeout(ms);
  const tap = async (button) => {
    await page.evaluate((b) => window.BC.input.setButton(b, true), button);
    await wait(80);
    await page.evaluate((b) => window.BC.input.setButton(b, false), button);
    await wait(300);
  };
  const visible = (sel) => page.evaluate((s) => { const el = document.querySelector(s); return !!el && !el.hidden && getComputedStyle(el).display !== 'none'; }, sel);
  const fov = () => page.evaluate(() => window.BC.camera.fov);
  const give = (id) => page.evaluate((w) => {
    const BC = window.BC;
    if (!BC.save.data.owned.weapons.includes(w)) BC.save.data.owned.weapons.push(w);
    BC.events.emit('weapon:owned', { id: w });
  }, id);
  /** Through the scope the view is exactly yaw / pitch from his eye: point it at (x, y, z). */
  const lookAt = (x, y, z) => page.evaluate(([tx, ty, tz]) => {
    const BC = window.BC, p = BC.player.position, S = BC.config.get('camera').aim.scope;
    const dx = tx - p.x, dz = tz - p.z;
    const yaw = Math.atan2(dx, dz);
    const ex = p.x + Math.sin(yaw) * S.eyeAhead, ez = p.z + Math.cos(yaw) * S.eyeAhead, ey = p.y + S.eyeHeight;
    BC.cameraRig.yaw = yaw;
    BC.cameraRig.pitch = Math.atan2(ey - ty, Math.hypot(tx - ex, tz - ez));
    BC.player.heading = yaw;
  }, [x, y, z]);

  try {
    await page.addInitScript(() => { localStorage.clear(); });
    await page.goto(url);
    await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
    await page.evaluate(() => { window.BC.input.usingTouch = true; window.BC.events.emit('weapons:lose', {}); });
    await wait(300);
    const baseFov = await fov();

    // ---- fists: no crosshair, no নিশানা
    check(!(await visible('#crosshair')), 'no crosshair with fists');
    check(!(await visible('.touch-aim')), 'no নিশানা button with fists');

    // ---- pistol: crosshair on phones, hip view
    await give('pistol');
    await wait(500);
    check(await visible('#crosshair'), 'phone shows the crosshair with a gun');
    check(await visible('.touch-aim'), 'নিশানা button shows with a gun');
    check(await page.evaluate(() => window.BC.cameraRig.aimLevel === 'hip'), 'gun drawn = hip view');
    await shot('hip');

    // ---- tap নিশানা: aiming view
    await tap('aim');
    await wait(500);
    check(await page.evaluate(() => window.BC.cameraRig.aimLevel === 'ads' && window.BC.debugAim.ads), 'tap নিশানা = aiming');
    check((await fov()) < baseFov, `aiming zooms in a little (fov ${(await fov()).toFixed(1)})`);
    check(await page.evaluate(() => document.querySelector('#touch').classList.contains('aiming')), 'নিশানা button stays lit while aiming');
    await shot('ads');
    // Crosshair opens up while firing full-auto (assault rifle).
    const gap = () => page.evaluate(() => parseFloat(document.querySelector('#crosshair').style.getPropertyValue('--gap')));
    await tap('aim'); // back to hip (wider)
    await give('rifle');
    await wait(600);
    const g0 = await gap();
    await page.evaluate(() => { window.BC.cameraRig.pitch = -0.1; window.BC.input.setButton('attack', true); });
    await wait(700);
    const g1 = await gap();
    await page.evaluate(() => window.BC.input.setButton('attack', false));
    check(g1 > g0, `crosshair opens up while firing (${g0}px → ${g1}px)`);
    await wait(2500);
    const g2 = await gap();
    check(g2 < g1, `and closes again after (${g2}px)`);

    // ---- sniper: scope + zoom steps
    await give('sniper');
    await wait(600);
    await tap('aim');
    await wait(700);
    check(await visible('#scope-view'), 'sniper: scope ring shows');
    check(!(await visible('#crosshair')), 'sniper: normal crosshair hidden in the scope');
    const W = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/weapons.json'), 'utf8'));
    const zooms = W.weapons.find((w) => w.id === 'sniper').scope.zoom;
    check(Math.abs((await fov()) - baseFov / zooms[0]) < 0.6, `scope zoom ${zooms[0]}× (fov ${(await fov()).toFixed(1)})`);
    check(await visible('.touch-zoom'), 'জুম button shows in the scope');
    const eye = await page.evaluate(() => {
      const c = window.BC.camera.position, p = window.BC.player.position;
      return { dy: c.y - p.y, flat: Math.hypot(c.x - p.x, c.z - p.z) };
    });
    check(eye.flat < 0.6 && eye.dy > 1.3, `scope view is at his eye (${eye.flat.toFixed(2)} m, ${eye.dy.toFixed(2)} m up)`);
    await shot('scope-4x');
    await tap('zoom');
    await wait(700);
    check(Math.abs((await fov()) - baseFov / zooms[1]) < 0.6, `জুম: ${zooms[1]}× (fov ${(await fov()).toFixed(1)})`);
    await shot('scope-8x');
    await tap('zoom');
    await wait(400);

    // ---- shoot a vehicle through the scope (not a person)
    const car = await page.evaluate(() => {
      const BC = window.BC, p = BC.player.position;
      const list = BC.fleet.vehicles.filter((v) => !v.removed && v.state === 'ok' && !v.tags.police);
      let best = null;
      for (const v of list) {
        const d = Math.hypot(v.x - p.x, v.z - p.z);
        if (d < 8 || d > 120) continue;
        const free = BC.world.collision.raycast(p.x, p.z, (v.x - p.x) / d, (v.z - p.z) / d, d, 1);
        if (free < d - 2.5) continue;
        if (!best || d < best.d) best = { v, d };
      }
      if (!best) return null;
      const v = best.v;
      return { id: v.id, health: v.health, d: best.d };
    });
    check(!!car, `a vehicle in clear view (${car ? car.d.toFixed(0) + ' m' : 'none'})`);
    if (car) {
      let hitVehicle = false;
      for (let i = 0; i < 3 && !hitVehicle; i++) {
        const v = await page.evaluate((id) => { const v = window.BC.fleet.vehicles.find((x) => x.id === id); return v && { x: v.x, y: v.y + v.T.size[2] * 0.45, z: v.z }; }, car.id);
        await lookAt(v.x, v.y, v.z);
        await wait(250);
        const kind = await page.evaluate(() => window.BC.debugAim.hover?.kind);
        const hit = page.evaluate(() => new Promise((r) => { const off = window.BC.events.on('combat:hit', (e) => { off(); r(e); }); setTimeout(() => { off(); r(null); }, 1500); }));
        await tap('attack');
        const e = await hit;
        if (e?.kind === 'vehicle') hitVehicle = true;
        else console.log(`      (try ${i + 1}: crosshair on ${kind}, hit ${e?.kind || 'nothing'})`);
        await wait(1400); // sniper reload
      }
      const after = await page.evaluate((id) => window.BC.fleet.vehicles.find((x) => x.id === id)?.health, car.id);
      check(hitVehicle && after < car.health, `sniper shot damages the vehicle (${car.health} → ${after})`);
    }

    // ---- shoot a wall
    const wall = await page.evaluate(() => {
      const BC = window.BC, p = BC.player.position;
      for (let a = 0; a < Math.PI * 2; a += 0.1) {
        const d = BC.world.collision.raycast(p.x, p.z, Math.sin(a), Math.cos(a), 60, 1);
        if (d > 4 && d < 55) return { x: p.x + Math.sin(a) * (d + 0.5), z: p.z + Math.cos(a) * (d + 0.5), y: p.y + 1.6, d };
      }
      return null;
    });
    check(!!wall, `a wall nearby (${wall ? wall.d.toFixed(0) + ' m' : 'none'})`);
    if (wall) {
      await page.evaluate(() => { for (const t of window.BC.targets.list) if (!t.isPlayer) t.dead = true; }); // nobody in the way
      await lookAt(wall.x, wall.y, wall.z);
      await wait(300);
      const h = await page.evaluate(() => ({ kind: window.BC.debugAim.hover?.kind, dist: window.BC.debugAim.hover?.dist }));
      check(h.kind === 'wall', `crosshair on the wall (${h.kind}, ${h.dist?.toFixed(1)} m)`);
      await shot('wall');
    }

    // ---- stop aiming / vehicle: normal view back
    await tap('aim');
    await wait(800);
    check(!(await visible('#scope-view')), 'stop aiming: scope gone');
    check(Math.abs((await fov()) - baseFov) < 0.5, `stop aiming: normal view (fov ${(await fov()).toFixed(1)})`);
    await page.evaluate(() => { window.BC.events.emit('weapons:lose', {}); });
    await wait(400);
    check(await page.evaluate(() => window.BC.cameraRig.aimLevel === 'off'), 'fists again: aim view off');
    check(!(await visible('#crosshair')) && !(await visible('.touch-aim')), 'fists again: crosshair and নিশানা hidden');
    check(problems.length === 0, `no console errors${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
  } catch (e) {
    console.error(e);
    failures++;
  }
  await browser.close();
  server.close();
  console.log(failures ? `AIM CHECK FAILED (${failures})` : 'AIM CHECK PASSED');
  process.exit(failures ? 1 : 0);
})();
