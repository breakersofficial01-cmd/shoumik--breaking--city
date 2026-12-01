// Physics check (Jolt extras, 2026-12-01) — a tool for Claude sessions, not part of the game.
//   low     on Low, Jolt is never downloaded and explosions still work (no flying debris)
//   ready   on Medium, Jolt loads a few seconds after the start (?jolt=1: test browsers skip it otherwise)
//   blast   an explosion in a street: debris chunks fly and land ON the ground (never fall
//           through); photos while it happens
//   ragdoll a blast next to a 3D person: a real ragdoll (11 pieces) flies, the limbs stay joined,
//           it lies on the ground; the cap of moving ragdolls per quality holds; close-up photos
//   wreck   a car blows up: it flies up, tumbles and lies where it lands; the fleet keeps it there
//   clean   after a while every chunk is gone, the Jolt walls are removed, the world is empty
// plus the time Jolt takes per frame, and no console errors.
//
//   node tools/physics-check.js --three <dir of three@0.170.0> --jolt <dir of jolt-physics@1.1.1> --out <folder> [--only low,blast,ragdoll,wreck,clean]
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
const only = arg('only', 'low,blast,ragdoll,wreck,clean').split(',');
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
    const high = await page.evaluate(() => { const g = window.BC; return Math.max(0, ...g.physicsFx.debris.list.map((c) => c.pos.y - g.world.heightAt(c.pos.x, c.pos.z))); });
    console.log(`  highest chunk ${high.toFixed(1)} m above the ground`);
    await page.waitForTimeout(800);
    await shot('blast-1s');
    await page.waitForTimeout(3500);
    const rest = await page.evaluate(() => { const g = window.BC; return g.physicsFx.debris.list.map((c) => c.pos.y - g.world.heightAt(c.pos.x, c.pos.z)); });
    const below = rest.filter((d) => d < -0.4).length;
    check(rest.length > 0 && below === 0, `the chunks land on the ground (${rest.length} chunks, ${below} below it)`);
    await shot('blast-landed');
  }

  // ---------------------------------------------------------------- ragdoll
  if (only.includes('ragdoll')) {
    console.log('--- ragdoll');
    check(await wait(page, () => window.BC.crowd.realState === 'ready' && [...window.BC.crowd.people].some((p) => p.real && p.anim), null, 120000), '3D people are there');
    const R = await page.evaluate(() => window.BC.config.get('physics').ragdoll);
    // A blast right next to the nearest 3D person (knocks him down → ragdoll).
    const info = await page.evaluate(() => {
      const g = window.BC, p0 = g.player.position;
      let best = null, bd = 40;
      for (const q of g.crowd.people) { if (!q.real || !q.anim || q.ragdoll) continue; const d = Math.hypot(q.x - p0.x, q.z - p0.z); if (d < bd) { bd = d; best = q; } }
      if (!best) return null;
      const x = best.x + 1.2, z = best.z + 0.4;
      g.__rdTarget = best;
      const cx = best.x - 6, cz = best.z + 6;
      g.cameraRig.lookOverride = { x: cx, y: g.world.heightAt(cx, cz) + 2.5, z: cz, tx: best.x, ty: g.world.heightAt(best.x, best.z) + 1, tz: best.z };
      g.physicsFx.blast(x, z, 6);
      return { down: best.anim.current, ragdoll: !!best.ragdoll };
    });
    check(!!info, 'a 3D person near the blast');
    console.log(`  after the blast: ${JSON.stringify(info)} ${JSON.stringify(await page.evaluate(() => window.BC.physicsFx.report()))}`);
    check(!!info?.ragdoll, 'the knocked-down 3D person becomes a ragdoll');
    const parts = await page.evaluate(() => window.BC.__rdTarget.ragdoll?.parts.length || 0);
    check(parts === R.parts.length, `all ${R.parts.length} pieces are made (${parts})`);
    // Follow it with the camera while it flies.
    await page.evaluate(() => {
      const g = window.BC, rd = g.__rdTarget.ragdoll;
      const follow = () => { if (!rd || !g.cameraRig.lookOverride) return; const a = rd.anchor; const o = g.cameraRig.lookOverride; o.tx = a.x; o.tz = a.z; o.ty = (rd.byId.get('pelvis')?.pos.y ?? a.y) + 0.2; requestAnimationFrame(follow); };
      follow();
    });
    await page.waitForTimeout(500);
    await shot('ragdoll-flying');
    await page.waitForTimeout(500);
    await shot('ragdoll-flying2');
    check(await wait(page, () => !window.BC.__rdTarget.ragdoll || !window.BC.__rdTarget.ragdoll.moving, null, 90000), 'it comes to rest');
    const res = await page.evaluate(() => {
      const g = window.BC, rd = g.__rdTarget.ragdoll;
      if (!rd) return null;
      const c = rd.check((x, z) => g.world.heightAt(x, z));
      const pel = rd.byId.get('pelvis').pos;
      return { gap: rd.maxGap, low: c.low, lying: pel.y - g.world.heightAt(pel.x, pel.z), t: rd.t };
    });
    if (res) console.log(`  flight ${res.t.toFixed(1)} s · biggest joint gap ${(res.gap * 100).toFixed(1)} cm · lowest piece ${res.low.toFixed(2)} m · pelvis ${res.lying.toFixed(2)} m above the ground`);
    check(!!res, 'the ragdoll lies there (kept until the person gets up or is removed)');
    check(!!res && res.gap < 0.15, `the limbs stay joined (biggest gap ${res ? (res.gap * 100).toFixed(1) : '?'} cm)`);
    check(!!res && res.low > -0.15 && res.lying < 0.8, 'it lies on the ground (not under it, not floating)');
    await page.waitForTimeout(400);
    await shot('ragdoll-landed');
    await page.evaluate(() => {
      const g = window.BC, rd = g.__rdTarget.ragdoll;
      if (!rd) return;
      const a = rd.anchor, y = g.world.heightAt(a.x, a.z);
      g.cameraRig.lookOverride = { x: a.x + 2.2, y: y + 1.6, z: a.z + 1.8, tx: a.x, ty: y + 0.15, tz: a.z };
    });
    await page.waitForTimeout(500);
    await shot('ragdoll-closeup');
    // The cap: several blasts in a crowd at once never make more moving ragdolls than allowed.
    const cap = await page.evaluate(async () => {
      const g = window.BC, p0 = g.player.position;
      let most = 0;
      const ppl = [...g.crowd.people].filter((q) => q.real && q.anim && !q.ragdoll).sort((a, b) => Math.hypot(a.x - p0.x, a.z - p0.z) - Math.hypot(b.x - p0.x, b.z - p0.z));
      for (const q of ppl.slice(0, 6)) g.physicsFx.blast(q.x + 1, q.z, 6);
      for (let i = 0; i < 20; i++) { most = Math.max(most, g.physicsFx.report().ragdollsMoving); await new Promise((r) => setTimeout(r, 100)); }
      return { most, max: g.config.get('physics').ragdoll.max[g.qualityName] };
    });
    check(cap.most <= cap.max, `moving ragdolls at once: ${cap.most} (max ${cap.max} on this quality)`);
    await page.evaluate(() => { window.BC.cameraRig.lookOverride = null; });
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
    const ok = await wait(page, () => { const r = window.BC.physicsFx.report(); return r.debris === 0 && r.statics === 0 && r.bodies === 0 && r.ragdollsMoving === 0; }, null, (C.debris.life + C.debris.shrink + C.ragdoll.maxSeconds + 20) * 4000);
    const r = await page.evaluate(() => window.BC.physicsFx.report());
    check(ok, `everything is cleaned up (${r.debris} debris, ${r.statics} statics, ${r.bodies} bodies, ${r.ragdollsMoving} moving ragdolls)`);
    console.log(`  Jolt time per frame (smoothed): ${r.stepMs} ms (headless, slow software browser)`);
  }

  check(problems.length === 0, `no console errors${problems.length ? `: ${problems.slice(0, 5).join(' | ')}` : ''}`);
  await browser.close();
  server.close();
  console.log(fails.length ? `\nPHYSICS CHECK FAILED (${fails.length})` : '\nPHYSICS CHECK PASSED');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
