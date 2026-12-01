// Car-hit check (2026-12-01) — a tool for Claude sessions, not part of the game.
// A "vehicle" (a moving circle in world.collision.dynamic, like the vehicles feature makes, driven by
// the player) runs into a pedestrian:
//   medium  slow (5 m/s) on a 3D person: a Jolt ragdoll is shoved over, lands on the ground, the
//           person gets up (getUp) where the body lies; fast (20 m/s): thrown far and high, dies,
//           fades out after people.vehicleDeadSeconds and is removed; the cap: 5 hits at once never
//           make more than ragdoll.max moving ragdolls; camera shake; photos
//   low     no Jolt: the fall animation (stumble / knocked back / flip) on a physics arc with bounces,
//           survivors get up; photos
// plus no console errors.
//
//   node tools/carhit-check.js --three <dir of three@0.170.0> --jolt <dir of jolt-physics@1.1.1> --out <folder> [--only medium,low]

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const joltDir = arg('jolt', null);
const outDir = arg('out', path.join(ROOT, 'shots'));
const only = arg('only', 'medium,low').split(',');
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

async function openGame(browser, quality, problems) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${quality}] ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`[${quality}] ${e.stack || e.message}`));
  await page.route(/cdn\.jsdelivr\.net\/npm\/(three|jolt-physics)@[^/]+\//, (route) => {
    const url = route.request().url();
    const dir = /jolt-physics@/.test(url) ? joltDir : threeDir;
    const file = dir && path.join(dir, url.replace(/^.*(three|jolt-physics)@[^/]+\//, ''));
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript', body: fs.readFileSync(file) });
  });
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=12&jolt=1`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  await page.evaluate(() => {
    const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none';
    // Photos: the tool can aim the camera at the victim (the game keeps calling cameraRig.update).
    const rig = window.BC.cameraRig, cam = window.BC.camera, orig = rig.update.bind(rig);
    rig.update = (...a) => { orig(...a); const o = rig.lookOverride; if (o) { cam.position.set(o.x, o.y, o.z); cam.lookAt(o.tx, o.ty, o.tz); } };
  });
  return page;
}

// In the page: run a player's "car" into the pedestrian `ped` at `speed` m/s; follow him with the camera.
const HIT = ({ index, speed, needReal }) => {
  const g = window.BC, p0 = g.player.position, cam = g.camera.position;
  // The victim: the nearest walking person (a 3D one on Medium) not hit before.
  const taken = new Set(Object.values(g.__victims || {}));
  const ped = g.debugPeds.filter((p) => p.active && p.state === 'walk' && !taken.has(p) && (!needReal || (p.person?.real && Math.hypot(p.x - cam.x, p.z - cam.z) < 40)))
    .sort((a, b) => Math.hypot(a.x - p0.x, a.z - p0.z) - Math.hypot(b.x - p0.x, b.z - p0.z))[0];
  if (!ped) return false;
  g.__victims[index] = ped;
  const dx = Math.sin(ped.heading + 1.2), dz = Math.cos(ped.heading + 1.2);
  const car = { kind: 'vehicle', x: ped.x - dx * 1.0, z: ped.z - dz * 1.0, r: 1.2, vx: dx * speed, vz: dz * speed, speed, owner: { driver: 'player' } };
  g.world.collision.dynamic.add(car);
  const t0 = { x: ped.x, z: ped.z, y: ped.y };
  const track = g.__track[index] = { t0, maxY: 0, dist: 0, states: [], ragdoll: false, fly: false, bounces: 0, maxPelvis: 0 };
  const cx = ped.x - dz * 7 - dx * 2, cz = ped.z + dx * 7 - dz * 2;
  g.cameraRig.lookOverride = { x: cx, y: g.world.heightAt(cx, cz) + 2.2, z: cz, tx: ped.x, ty: 1, tz: ped.z };
  const step = () => {
    if (car && g.world.collision.dynamic.has(car) && (ped.state === 'down' || ped.state === 'dead')) g.world.collision.dynamic.delete(car);
    if (!ped.active) { track.removed = true; return; }
    const rd = ped.person?.ragdoll;
    if (rd) { track.ragdoll = true; const pel = rd.byId.get('pelvis'); if (pel) track.maxPelvis = Math.max(track.maxPelvis, pel.pos.y - g.world.heightAt(pel.pos.x, pel.pos.z)); }
    if (ped.fly) { track.fly = true; track.maxY = Math.max(track.maxY, ped.fly.y); track.bounces = ped.fly.bounces; }
    if (track.states[track.states.length - 1] !== ped.state) track.states.push(ped.state);
    track.dist = Math.hypot(ped.x - t0.x, ped.z - t0.z);
    track.opacity = ped.person?.opacity ?? 1;
    track.anim = ped.animator.current;
    if (track.variant == null && ped.animator.current === 'down') track.variant = ped.animator.action?.ctx?.variant ?? null;
    const o = g.cameraRig.lookOverride;
    if (o && g.__follow === index) { o.tx = ped.x; o.tz = ped.z; o.ty = (rd ? rd.byId.get('pelvis').pos.y : ped.y + 0.6); }
    requestAnimationFrame(step);
  };
  g.__follow = index;
  step();
  return true;
};

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const problems = [];
  const fails = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  const wait = (page, fn, a, timeout = 120000) => page.waitForFunction(fn, a, { timeout, polling: 200 }).then(() => true, () => false);

  for (const quality of ['medium', 'low'].filter((q) => only.includes(q))) {
    console.log(`--- ${quality}`);
    const page = await openGame(browser, quality, problems);
    const shot = (name) => page.screenshot({ path: path.join(outDir, `carhit-${quality}-${name}.png`) });
    if (quality === 'medium') {
      check(await wait(page, () => window.BC.physicsFx.state === 'ready', null, 90000), 'Jolt is ready');
      await page.evaluate(() => { for (const id of ['model.people', 'image.people.skins']) window.BC.streamer.start(id); });
      check(await wait(page, () => window.BC.crowd.realState === 'ready' && window.BC.debugPeds.filter((p) => p.active && p.person?.real).length >= 6, null, 150000), '3D people are there');
    } else {
      check(await wait(page, () => window.BC.debugPeds.filter((p) => p.active).length >= 6, null, 60000), 'people are there');
    }
    const needReal = quality === 'medium';
    await page.evaluate(() => { window.BC.__victims = {}; window.BC.__track = {}; });

    // ---- slow hit: shoved over, gets up
    check(await page.evaluate(HIT, { index: 0, speed: 5, needReal }), 'a victim for the slow hit');
    await page.waitForTimeout(350); await shot('slow-1');
    await page.waitForTimeout(500); await shot('slow-2');
    const got = await wait(page, () => { const t = window.BC.__track[0]; return t.states.includes('getup') || t.states.includes('flee'); }, null, 60000);
    await shot('slow-getup');
    let t = await page.evaluate(() => window.BC.__track[0]);
    console.log(`  slow: ${JSON.stringify({ states: t.states, ragdoll: t.ragdoll, fly: t.fly, maxY: +t.maxY.toFixed(2), maxPelvis: +t.maxPelvis.toFixed(2), dist: +t.dist.toFixed(2), bounces: t.bounces, variant: t.variant })}`);
    check(t.states.includes('down') && !t.states.includes('dead'), 'slow hit: knocked down, not killed');
    if (quality === 'medium') check(t.ragdoll, 'slow hit on a 3D person: a Jolt ragdoll');
    else check(t.fly && t.variant === 1, 'slow hit on Low: stumble animation on a physics arc');
    check(t.dist > 0.3 && t.dist < 4, `slow hit: shoved ${t.dist.toFixed(1)} m (a shove, not a throw)`);
    check(got, 'he gets up (getUp) and runs');
    const shake = await page.evaluate(() => window.BC.cameraRig.trauma ?? 0);
    console.log(`  camera trauma after the hits so far: ${shake.toFixed(2)}`);

    // ---- fast hit: thrown up and over, dies, fades out
    check(await page.evaluate(HIT, { index: 1, speed: 20, needReal }), 'a victim for the fast hit');
    const tr0 = await page.evaluate(() => window.BC.cameraRig.trauma ?? 0);
    check(tr0 > 0.2, `the camera shakes (trauma ${tr0.toFixed(2)})`);
    await page.waitForTimeout(250); await shot('fast-1');
    await page.waitForTimeout(400); await shot('fast-2');
    await page.waitForTimeout(500); await shot('fast-3');
    await wait(page, () => { const g = window.BC, t = g.__track[1], v = g.__victims[1]; return !v.airborne && t.states.includes('dead'); }, null, 60000);
    await page.evaluate(() => {
      const g = window.BC, v = g.__victims[1], a = v.person?.ragdoll?.anchor || v, y = g.world.heightAt(a.x, a.z);
      g.__follow = -1;
      g.cameraRig.lookOverride = { x: a.x + 2.4, y: y + 1.7, z: a.z + 2.0, tx: a.x, ty: y + 0.15, tz: a.z };
    });
    await page.waitForTimeout(500); await shot('fast-landed');
    t = await page.evaluate(() => window.BC.__track[1]);
    console.log(`  fast: ${JSON.stringify({ states: t.states, ragdoll: t.ragdoll, fly: t.fly, maxY: +t.maxY.toFixed(2), maxPelvis: +t.maxPelvis.toFixed(2), dist: +t.dist.toFixed(2), bounces: t.bounces, variant: t.variant })}`);
    check(t.states.includes('dead'), 'fast hit (above runOverKillSpeed): killed');
    check(t.dist > 4, `fast hit: thrown ${t.dist.toFixed(1)} m`);
    if (quality === 'medium') {
      check(t.ragdoll && t.maxPelvis > 1.0, `fast hit: the ragdoll is thrown up (hips ${t.maxPelvis.toFixed(2)} m high)`);
      const res = await page.evaluate(() => { const g = window.BC, rd = g.__victims[1].person?.ragdoll; if (!rd) return null; const c = rd.check((x, z) => g.world.heightAt(x, z)); return { gap: rd.maxGap, low: c.low }; });
      if (res) check(res.gap < 0.15 && res.low > -0.15, `the ragdoll stays joined (gap ${(res.gap * 100).toFixed(1)} cm) and lies on the ground (lowest piece ${res.low.toFixed(2)} m)`);
    } else {
      check(t.fly && t.variant === 3 && t.maxY > 0.8, `fast hit on Low: flip animation on an arc ${t.maxY.toFixed(2)} m high, ${t.bounces} bounce(s)`);
    }
    const fade = await wait(page, () => { const t = window.BC.__track[1]; return t.removed || t.opacity < 0.6; }, null, 90000);
    await shot('fast-fading');
    check(fade, 'the body fades out');
    check(await wait(page, () => window.BC.__track[1].removed, null, 60000), `the body is removed (people.vehicleDeadSeconds)`);

    // ---- the cap (Medium): five hits at once
    if (quality === 'medium') {
      await page.evaluate(() => { window.BC.cameraRig.lookOverride = null; });
      await page.waitForTimeout(300);
      const cap = await page.evaluate(async () => {
        // The same event the pedestrians feature sends, for five 3D people at once.
        const g = window.BC, cam = g.camera.position, before = g.physicsFx.report().carHits;
        const ppl = [...g.crowd.people].filter((p) => p.real && !p.ragdoll && p.visible && Math.hypot(p.x - cam.x, p.z - cam.z) < 40).slice(0, 5);
        let handled = 0;
        for (const p of ppl) { const e = { person: p, x: p.x, z: p.z, vx: 13, vz: 0, speed: 13, side: 1, handled: false }; g.events.emit('ped:struck', e); if (e.handled) handled++; }
        let most = 0;
        for (let i = 0; i < 30; i++) { most = Math.max(most, g.physicsFx.report().ragdollsMoving); await new Promise((r) => setTimeout(r, 100)); }
        return { made: ppl.length, handled, most, max: g.config.get('physics').ragdoll.max[g.qualityName], report: g.physicsFx.report(), before };
      });
      console.log(`  ${JSON.stringify(cap.report)}`);
      check(cap.made >= 4 && cap.handled === cap.made, `${cap.made} 3D people hit at once → ${cap.handled} ragdolls made (each new one freezes the oldest moving one)`);
      check(cap.most <= cap.max && cap.most >= 2, `moving ragdolls at once: ${cap.most} (max ${cap.max}; the oldest is frozen)`);
    }
    await page.close();
  }
  console.log(problems.length ? `console errors:\n  ${problems.slice(0, 8).join('\n  ')}` : 'ok   no console errors');
  if (problems.length) fails.push('console errors');
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nall checks passed');
  await browser.close();
  server.close();
  process.exit(fails.length ? 1 : 0);
})();
