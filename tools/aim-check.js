// Aim mode check (owner request 2026-12-01) for Claude sessions (not part of the game).
// Boots the game headless as a phone (?touch=1) with a fresh save and checks:
//   🎯 button hidden with fists, shown with a gun; tap = aim on (camera closer, crosshair, no lock
//   ring, slower look), a pistol shot at a person under the crosshair hits; sniper = scope zoom;
//   grenade launcher + grenade = flight arc and landing ring, and the shot lands near the ring;
//   second tap = aim off; losing the weapons hides the button and turns aim off.
// Fails on any console error or a wrong number. Saves screenshots into --out.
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
  const page = await browser.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, hasTouch: true });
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
  const visible = (sel) => page.evaluate((s) => { const el = document.querySelector(s); return !!el && !el.hidden && getComputedStyle(el).display !== 'none'; }, sel);
  const aimOn = () => page.evaluate(() => !!window.BC.input.held.aim);
  const tapAim = async () => { await page.click('.touch-aim'); await wait(500); };
  const fire = async () => {
    await page.evaluate(() => window.BC.input.setButton('attack', true));
    await wait(80);
    await page.evaluate(() => window.BC.input.setButton('attack', false));
    await wait(300);
  };
  /** Give a weapon (owned + ammo) and put it in his hand. */
  const give = async (id) => {
    await page.evaluate((i) => {
      const B = window.BC;
      if (!B.save.data.owned.weapons.includes(i)) B.save.data.owned.weapons.push(i);
      B.events.emit('weapon:owned', { id: i });
    }, id);
    await page.waitForFunction((i) => window.BC.player.weapon?.id === i, id, { timeout: 8000 });
    await wait(300);
  };
  /** Turn Shoumik + camera to a free direction (no wall within `free` m); optionally put a person `dist` m ahead. */
  const face = (free, dist = 0) => page.evaluate(([f, d]) => {
    const B = window.BC;
    const p = B.player;
    for (let a = 0; a < Math.PI * 2; a += 0.25) {
      const sx = Math.sin(a), sz = Math.cos(a);
      if (B.world.collision.raycast(p.position.x, p.position.z, sx, sz, f, 1) < f) continue;
      p.heading = a;
      B.cameraRig.yaw = a;
      B.cameraRig.pitch = 0.08;
      let ped = null;
      if (d) {
        ped = B.debugPeds.find((x) => x.active && x.state !== 'dead' && x.state !== 'down');
        if (!ped) return null;
        ped.x = p.position.x + sx * d; ped.z = p.position.z + sz * d; ped.state = 'pause'; ped.timer = 60; ped.speed = 0;
      }
      return { a, ped: ped ? B.debugPeds.indexOf(ped) : -1, life: ped?.life };
    }
    return null;
  }, [free, dist]);
  const ring = () => page.evaluate(() => {
    const s = window.BC.scene.children.find((c) => c.isMesh && c.geometry?.type === 'RingGeometry' && c.visible);
    const p = window.BC.player.position;
    return s ? { x: s.position.x, z: s.position.z, r: s.scale.x, far: Math.hypot(s.position.x - p.x, s.position.z - p.z) } : null;
  });

  try {
    await page.addInitScript(() => { if (!sessionStorage.getItem('kept')) { localStorage.clear(); sessionStorage.setItem('kept', '1'); } });
    await page.goto(url);
    await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
    const W = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/weapons.json'), 'utf8'));
    const M = W.aim.mode;
    const byId = (id) => W.weapons.find((w) => w.id === id);
    await page.evaluate(() => { const B = window.BC; B._blasts = []; B.events.on('explosion', (e) => { if (e.by === 'player') B._blasts.push(e); }); });
    await page.evaluate(() => window.BC.events.emit('weapons:lose', {}));
    await wait(600);

    // ---- fists: no aim button
    check(!(await visible('.touch-aim')), 'fists: no 🎯 button');

    // ---- pistol: aim on, shoot a person under the crosshair
    await give('pistol');
    check(await visible('.touch-aim'), 'pistol: 🎯 button shown');
    const label = await page.evaluate(() => document.querySelector('.touch-aim').textContent);
    check(label.includes('নিশানা'), `button label in Bangla ("${label}")`);
    const z0 = await page.evaluate(() => window.BC.cameraRig.zoom);
    await tapAim();
    check(await aimOn(), 'tap → aiming');
    check(await page.evaluate(() => document.querySelector('.touch-aim').classList.contains('on')), 'button lit while aiming');
    const cam = await page.evaluate(() => ({ zoom: window.BC.cameraRig.zoom, look: window.BC.cameraRig.lookScale }));
    check(cam.zoom < z0 - 0.2, `camera over the shoulder (zoom ${cam.zoom.toFixed(2)})`);
    check(Math.abs(cam.look - M.lookScale) < 1e-6, `slower look while aiming (${cam.look})`);
    check(await visible('#crosshair'), 'crosshair shown on the phone while aiming');
    const v = await face(14, 9);
    check(!!v && v.ped >= 0, 'a person 9 m ahead');
    await wait(400);
    check(await page.evaluate(() => document.querySelector('#crosshair').classList.contains('on-target')), 'crosshair turns red over the person');
    check(!(await visible('#lock-marker')), 'no auto lock ring while aiming');
    await shot('pistol');
    await fire();
    const after = await page.evaluate((i) => { const x = window.BC.debugPeds[i]; return { life: x.life, state: x.state }; }, v.ped);
    check(after.life < v.life || after.state === 'dead' || after.state === 'down', `pistol shot hit the person (life ${v.life} → ${after.life}, ${after.state})`);

    // ---- sniper: scope
    await give('sniper');
    check(await aimOn(), 'aim stays on after switching gun');
    await wait(700);
    const fov = await page.evaluate(() => window.BC.cameraRig.fovScale);
    check(Math.abs(fov - byId('sniper').aimFov) < 0.05, `sniper zooms in (fov × ${fov.toFixed(2)})`);
    check(await page.evaluate(() => document.querySelector('#crosshair').classList.contains('scope')), 'sniper shows the scope');
    await shot('sniper');

    // ---- grenade launcher: arc + landing ring, the shell lands near it
    await give('launcher');
    await face(40);
    await page.evaluate(() => { window.BC.cameraRig.pitch = 0.02; });
    await wait(700);
    const arc = await ring();
    check(!!arc, `launcher: landing ring shown (${arc ? arc.far.toFixed(1) : '-'} m away)`);
    check(arc && Math.abs(arc.r - byId('launcher').blastRadius) < 0.01, 'ring = blast size');
    check(await page.evaluate(() => window.BC.scene.children.some((c) => c.isLine && c.visible)), 'launcher: flight arc shown');
    check(!(await page.evaluate(() => document.querySelector('#crosshair').classList.contains('scope'))), 'no scope on the launcher');
    await shot('launcher');
    let n0 = await page.evaluate(() => window.BC._blasts.length);
    await fire();
    await page.waitForFunction((n) => window.BC._blasts.length > n, n0, { timeout: 8000 }).catch(() => {});
    const b1 = await page.evaluate(() => window.BC._blasts.at(-1));
    const d1 = b1 && arc ? Math.hypot(b1.x - arc.x, b1.z - arc.z) : 999;
    check(d1 < 3, `shell landed ${d1.toFixed(1)} m from the ring`);

    // ---- grenade: arc + ring, lands near it (it bounces a little)
    await give('grenade');
    await face(30);
    await page.evaluate(() => { window.BC.cameraRig.pitch = 0.25; });
    await wait(700);
    const g = await ring();
    check(!!g, `grenade: landing ring shown (${g ? g.far.toFixed(1) : '-'} m away)`);
    await shot('grenade');
    n0 = await page.evaluate(() => window.BC._blasts.length);
    await fire();
    await page.waitForFunction((n) => window.BC._blasts.length > n, n0, { timeout: 10000 }).catch(() => {});
    const b2 = await page.evaluate(() => window.BC._blasts.at(-1));
    const d2 = b2 && g ? Math.hypot(b2.x - g.x, b2.z - g.z) : 999;
    check(d2 < 4.5, `grenade exploded ${d2.toFixed(1)} m from the ring`);

    // ---- off again
    await give('pistol');
    await tapAim();
    check(!(await aimOn()), 'second tap → aim off');
    await wait(600);
    check(await page.evaluate(() => Math.abs(window.BC.cameraRig.fovScale - 1) < 0.02 && window.BC.cameraRig.lookScale === 1), 'camera back to normal');
    await tapAim();
    check(await aimOn(), 'aim on again');
    await page.evaluate(() => window.BC.events.emit('weapons:lose', {}));
    await wait(500);
    check(!(await aimOn()) && !(await visible('.touch-aim')), 'weapons lost → aim off, button hidden');
  } catch (err) {
    console.log('FAIL exception:', err.message);
    failures++;
  }
  if (problems.length) { console.log('FAIL console errors:\n' + problems.join('\n')); failures++; }
  await browser.close();
  server.close();
  console.log(failures ? `AIM CHECK FAILED (${failures})` : 'AIM CHECK PASSED');
  process.exit(failures ? 1 : 0);
})();
