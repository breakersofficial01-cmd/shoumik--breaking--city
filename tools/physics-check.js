// Physics check (Jolt extras, 2026-12-01) — a tool for Claude sessions, not part of the game.
//   low     on Low, Jolt is never downloaded and explosions still work (no flying debris)
//   ready   on Medium, Jolt loads a few seconds after the start (?jolt=1: test browsers skip it otherwise)
//   blast   an explosion in a street: debris chunks fly and land ON the ground (never fall
//           through), people nearby are thrown and land; photos while it happens
//   wreck   a car blows up: it flies up, tumbles and lies where it lands; the fleet keeps it there
//   clean   after a while every chunk is gone, the Jolt walls are removed, the world is empty
// plus the time Jolt takes per frame, and no console errors.
//
//   node tools/physics-check.js --three <dir of three@0.170.0> --jolt <dir of jolt-physics@1.1.1> --out <folder> [--only low,blast,wreck,clean]
// (npm i jolt-physics@1.1.1 in a scratch folder; --jolt = its node_modules/jolt-physics)

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const joltDir = arg('jolt', null);
const outDir = arg('out', path.join(ROOT, 'shots'));
const only = arg('only', 'low,blast,wreck,clean').split(',');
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

async function openGame(browser, quality, problems, joltRequests) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } });
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${quality}] ${m.text()}`); if (/physicsFx/.test(m.text())) console.log('  game:', m.text()); });
  page.on('pageerror', (e) => problems.push(`[${quality}] ${e.stack || e.message}`));
  // The CDN is not reachable from the sandbox: serve three.js and Jolt from local npm copies.
  await page.route(/cdn\.jsdelivr\.net\/npm\/(three|jolt-physics)@[^/]+\//, (route) => {
    const url = route.request().url();
    const jolt = /jolt-physics@/.test(url);
    if (jolt) joltRequests.push(url);
    const dir = jolt ? joltDir : threeDir;
    const file = dir && path.join(dir, url.replace(/^.*(three|jolt-physics)@[^/]+\//, ''));
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    const type = file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript';
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(file) });
  });
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=12&jolt=1`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
  await page.evaluate(() => { const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; });
  // Photos: the tool can steer the camera (the game keeps calling cameraRig.update).
  await page.evaluate(() => {
    const rig = window.BC.cameraRig, cam = window.BC.camera, orig = rig.update.bind(rig);
    rig.update = (...a) => { orig(...a); const o = rig.lookOverride; if (o) { cam.position.set(o.x, o.y, o.z); cam.lookAt(o.tx, o.ty, o.tz); } };
  });
  return page;
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const problems = [];
  const fails = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  const wait = (page, fn, a, timeout = 120000) => page.waitForFunction(fn, a, { timeout, polling: 200 }).then(() => true, () => false);

  // ---------------------------------------------------------------- low
  if (only.includes('low')) {
    console.log('--- low');
    const req = [];
    const page = await openGame(browser, 'low', problems, req);
    await page.waitForTimeout(9000);
    const r = await page.evaluate(() => window.BC.physicsFx.report());
    check(r.state === 'off' && req.length === 0, `Low: Jolt is not downloaded (state ${r.state}, ${req.length} requests)`);
    await page.evaluate(() => { const p = window.BC.player.position; window.BC.physicsFx.blast(p.x + 6, p.z); });
    await page.waitForTimeout(1500);
    check((await page.evaluate(() => window.BC.physicsFx.report().debris)) === 0, 'Low: an explosion works as before (no debris)');
    await page.close();
  }

  const req = [];
  const page = await openGame(browser, 'medium', problems, req);
  const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log('--- ready');
  check(await wait(page, () => window.BC.physicsFx.state === 'ready', null, 90000), 'Medium: Jolt loads after the start');
  console.log(`  ${req.length} Jolt files downloaded`);
  await page.evaluate(() => { for (const id of ['model.people', 'image.people.skins']) window.BC.streamer.start(id); });
  await page.waitForTimeout(4000);

  // ---------------------------------------------------------------- blast
  if (only.includes('blast')) {
    console.log('--- blast');
    const near = await page.evaluate(() => {
      const g = window.BC, p = g.player.position;
      // The blast goes off next to the nearest pedestrian (so somebody is thrown).
      let best = null, bd = 40;
      for (const q of g.crowd.people) { if (!q.anim || !q.visible) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd && d > 4) { bd = d; best = q; } }
      const x = best ? best.x + 1.5 : p.x + 8, z = best ? best.z : p.z;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1;
      const cx = x + (dx / d) * 16, cz = z + (dz / d) * 16;
      g.cameraRig.lookOverride = { x: cx, y: g.world.heightAt(cx, cz) + 5, z: cz, tx: x, ty: g.world.heightAt(x, z) + 1.5, tz: z };
      g.physicsFx.blast(x, z, 7);
      return { ped: !!best };
    });
    await page.waitForTimeout(250);
    await shot('blast-0.25s');
    const mid = await page.evaluate(() => window.BC.physicsFx.report());
    console.log(`  ${JSON.stringify(mid)}`);
    check(mid.debris > 0 && mid.statics > 0, `debris chunks fly (${mid.debris}) with Jolt ground / walls (${mid.statics} statics)`);
    check(!near.ped || mid.peopleThrown > 0, `people near the blast are thrown (${mid.peopleThrown})`);
    const high = await page.evaluate(() => { const g = window.BC; return Math.max(0, ...g.physicsFx.debris.list.map((c) => c.pos.y - g.world.heightAt(c.pos.x, c.pos.z))); });
    console.log(`  highest chunk ${high.toFixed(1)} m above the ground`);
    await page.waitForTimeout(800);
    await shot('blast-1s');
    await page.waitForTimeout(3500);
    const rest = await page.evaluate(() => { const g = window.BC; return g.physicsFx.debris.list.map((c) => c.pos.y - g.world.heightAt(c.pos.x, c.pos.z)); });
    const below = rest.filter((d) => d < -0.4).length;
    check(rest.length > 0 && below === 0, `the chunks land on the ground (${rest.length} chunks, ${below} below it)`);
    await shot('blast-landed');
    // Headless runs in slow motion: wait (game time) until every thrown person is down.
    await wait(page, () => window.BC.physicsFx.flights.people.every((f) => f.state !== 'fly'), null, 60000);
    await page.waitForTimeout(500);
    await shot('blast-people-landed');
    await page.evaluate(() => { window.BC.cameraRig.lookOverride = null; });
    const ppl = await page.evaluate(() => window.BC.physicsFx.flights.people.map((f) => ({ state: f.state, dy: f.p.fly ? f.p.fly.y - window.BC.world.heightAt(f.p.fly.x, f.p.fly.z) : 0 })));
    if (ppl.length) {
      console.log(`  thrown people: ${ppl.map((p) => `${p.state} ${p.dy.toFixed(2)} m`).join(', ')}`);
      check(ppl.every((p) => p.state !== 'fly' && Math.abs(p.dy) < 0.5), 'thrown people have landed on the ground');
    }
  }

  // ---------------------------------------------------------------- wreck
  if (only.includes('wreck')) {
    console.log('--- wreck');
    const id = await page.evaluate(() => {
      const g = window.BC, p = g.player.position, f = g.cameraRig.forward();
      const v = g.fleet.create('sedan', { x: p.x + f.x * 14, z: p.z + f.z * 14, heading: 1.2 });
      if (!v) return null;
      g.__wreck = v;
      g.__wreckMax = 0;
      const tick = () => { const w = g.__wreck; if (!w || w.removed || g.__wreckDone) return; g.__wreckMax = Math.max(g.__wreckMax, w.y - g.world.heightAt(w.x, w.z)); requestAnimationFrame(tick); };
      setTimeout(() => { g.fleet.damageModel.explode(v); tick(); }, 300);
      return v.id;
    });
    check(!!id, 'a car to blow up');
    await page.waitForTimeout(700);
    await shot('wreck-flying');
    check(await page.evaluate(() => window.BC.physicsFx.report().wrecksFlown > 0), 'the exploding car flies (Jolt body)');
    check(await wait(page, () => !window.BC.__wreck.flight, null, 60000), 'it lands and stops');
    await page.waitForTimeout(800);
    const w = await page.evaluate(() => { const g = window.BC, v = g.__wreck; g.__wreckDone = true; return { max: g.__wreckMax, q: !!v.flightQuat, state: v.state, landing: g.physicsFx.report().lastLanding }; });
    const how = !w.landing ? '?' : w.landing.upright > 0.7 ? 'on its wheels' : w.landing.upright < -0.7 ? 'on its roof' : 'on its side';
    console.log(`  flew ${w.max.toFixed(1)} m high, lies ${how}, ${w.state}`);
    check(w.max > 1.5, `it flew up (${w.max.toFixed(1)} m)`);
    check(w.q && w.state === 'wreck', 'it lies where it landed (its landed rotation is kept)');
    await page.evaluate(() => { const g = window.BC, v = g.__wreck; g.cameraRig.lookOverride = { x: v.x + 6, y: v.y + 4, z: v.z + 6, tx: v.x, ty: v.y + 0.6, tz: v.z }; });
    await page.waitForTimeout(600);
    await shot('wreck-landed');
    await page.evaluate(() => { window.BC.cameraRig.lookOverride = null; });
  }

  // ---------------------------------------------------------------- clean
  if (only.includes('clean')) {
    console.log('--- clean');
    const C = await page.evaluate(() => window.BC.config.get('physics'));
    const ok = await wait(page, () => { const r = window.BC.physicsFx.report(); return r.debris === 0 && r.statics === 0 && r.bodies === 0 && r.peopleFlying === 0; }, null, (C.debris.life + C.debris.shrink + C.people.holdSeconds + 20) * 4000);
    const r = await page.evaluate(() => window.BC.physicsFx.report());
    check(ok, `everything is cleaned up (${r.debris} debris, ${r.statics} statics, ${r.bodies} bodies, ${r.peopleFlying} people)`);
    console.log(`  Jolt time per frame (smoothed): ${r.stepMs} ms (headless, slow software browser)`);
  }

  check(problems.length === 0, `no console errors${problems.length ? `: ${problems.slice(0, 5).join(' | ')}` : ''}`);
  await browser.close();
  server.close();
  console.log(fails.length ? `\nPHYSICS CHECK FAILED (${fails.length})` : '\nPHYSICS CHECK PASSED');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
