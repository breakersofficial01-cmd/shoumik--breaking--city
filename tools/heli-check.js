// Helicopter check (Roadmap 2, Session 9) — a tool for Claude sessions, not part of the game.
// Boots the game headless and:
//   towers   helipad towers, two pads each, a resident helicopter waits on pad 1, the pads are on
//            the map; photos of a tower and its roof (day + night)
//   lift     the lift ring in front of a tower → E → Shoumik on the roof deck (y = roof); walking
//            keeps him on it; the roof lift ring → E → back on the street
//   steal    getting into the resident helicopter = crime 'stealHelicopter' (1 crime; 10 crimes = 1 star)
//   fly      take off (Space), climb past 100 m, fly forward (W) and turn (D): speed, tilt; the far
//            view grows (view distance, simple far chunks, camera pull); FPS logged on the pad and
//            flying high; the police helicopter (5 stars + 50 more crimes) flies above him
//   crash    flying into a tall building stops it (no flying through) and costs health
//   land     over another tower: down (Shift) onto its helipad → E → on that roof deck; lift down
//   ground   an empty helicopter sinks to the road; get in, hop, land on the road → E → street
//   buy      heli:grant (what the shop sends) → his helicopter waits on pad 2 of the next tower
// and fails on any console error. Headless runs are slow-motion (software rendering), so FPS
// numbers are much lower than on a phone: compare them with each other, not with phone numbers.
//
//   node tools/heli-check.js --three <dir of three@0.170.0> --out <folder> [--quality medium] [--only towers,lift,steal,fly,crash,land,ground,buy]
//
// Exit code 1 on console errors or a failed check.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = arg('out', path.join(ROOT, 'shots'));
const quality = arg('quality', 'medium');
const only = arg('only', 'towers,lift,steal,fly,crash,land,ground,buy').split(',');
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
  const fails = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); if (/helicop/.test(m.text())) console.log('  game:', m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=12`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
  await page.evaluate(() => { const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; });
  const wait = (fn, a, timeout = 120000) => page.waitForFunction(fn, a, { timeout, polling: 200 }).then(() => true, () => false);
  const sleep = (ms) => page.waitForTimeout(ms);
  const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
  const ev = (name, payload) => page.evaluate(({ name, payload }) => window.BC.events.emit(name, payload), { name, payload });
  const key = async (code, ms) => { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); };
  const holdUntil = async (code, fn, a, timeout = 60000) => { await page.keyboard.down(code); const ok = await wait(fn, a, timeout); await page.keyboard.up(code); return ok; };
  const state = () => page.evaluate(() => {
    const g = window.BC, h = g.helicopters.driving, p = g.player.position;
    return {
      mode: g.player.mode, deck: !!g.player.deck, px: p.x, py: p.y, pz: p.z,
      heli: h && { x: h.x, y: h.y, z: h.z, alt: h.y - g.world.heightAt(h.x, h.z), speed: h.speed, grounded: h.grounded, health: h.health, rpm: h.rpm, pitch: h.pitch },
      view: g.world.viewDistance, simple: g.world.chunks.stats.simple, built: g.world.chunks.stats.built, pull: g.cameraRig.pull,
    };
  });
  // Frames per second counted in the page over 3 s (requestAnimationFrame).
  const fps = () => page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); }));
  await page.evaluate(() => {
    window.__ev = [];
    for (const n of ['toast:show', 'crime:committed', 'heli:entered', 'heli:exited', 'heli:crash', 'wanted:changed']) {
      window.BC.events.on(n, (p) => window.__ev.push({ n, p: JSON.parse(JSON.stringify(p || {})) }));
    }
    // Photos: the camera looks from one point to another (the game keeps calling cameraRig.update).
    const rig = window.BC.cameraRig, cam = window.BC.camera;
    const orig = rig.update.bind(rig);
    rig.update = (...a) => { orig(...a); const o = rig.lookOverride; if (o) { cam.position.set(o.x, o.y, o.z); cam.lookAt(o.tx, o.ty, o.tz); } };
  });
  const look = (o) => page.evaluate((o) => { window.BC.cameraRig.lookOverride = o; }, o);
  const events = (n) => page.evaluate((n) => window.__ev.filter((e) => e.n === n).map((e) => e.p), n);
  const T = await page.evaluate(() => window.BC.helicopters.towers.map((t) => ({ id: t.id, cx: t.cx, cz: t.cz, roofY: t.roofY, own: !!t.own, street: t.liftStreet, roof: t.liftRoof, pads: t.pads, deck: t.deck })));
  const goTower = async (i) => { const t = T[i]; await ev('player:teleport', { x: t.street.x, z: t.street.z, heading: t.street.heading }); await sleep(600); };
  const pressE = async () => { await key('KeyE', 120); await sleep(1600); }; // + the lift / get-in fade
  const spawnAndBoard = async (type) => {
    await page.evaluate((type) => { const g = window.BC, p = g.player.position; g.helicopters.spawn(type, { x: p.x, y: g.world.heightAt(p.x, p.z), z: p.z + 6, heading: 0 }); }, type);
    await sleep(300); await pressE(); await sleep(2500);
  };
  await page.evaluate(() => window.BC.economy.addCash(2000000));

  // ---------------------------------------------------------------- towers
  if (only.includes('towers')) {
    console.log('--- towers');
    check(T.length >= 3, `${T.length} helipad towers (${T.map((t) => t.id).join(', ')})`);
    check(T.every((t) => t.pads.length === 2 && (t.own || t.roofY > 60)), 'two pads on every roof, roofs above 60 m (the villa roof is lower)');
    await goTower(0);
    check(await wait(() => window.BC.helicopters.list.some((h) => h.tags.resident), null, 30000), 'a resident helicopter waits on the pad');
    const blip = await page.evaluate(() => window.BC.features.get('minimap')?.blips?.get('helipads')?.length || 0);
    check(blip === T.length, `pads on the map (${blip})`);
    const t = T[0];
    const side = t.street.z < t.cz ? -1 : 1; // the tower's front side (towards the lift ring)
    const front = { x: t.cx - 110, y: 70, z: t.cz + side * 130, tx: t.cx, ty: 55, tz: t.cz };
    await look(front); await sleep(2500); await shot('tower-day');
    await look({ x: t.cx - 32, y: t.roofY + 30, z: t.cz + side * 32, tx: t.cx, ty: t.roofY, tz: t.cz });
    await sleep(1500); await shot('roof-day');
    await ev('time:set', { hour: 21 }); await sleep(1500); await shot('roof-night');
    await look(front); await sleep(1500); await shot('tower-night');
    await ev('time:set', { hour: 12 }); await look(null);
  }

  // ---------------------------------------------------------------- lift
  if (['lift', 'steal', 'fly'].some((x) => only.includes(x))) {
    console.log('--- lift');
    await goTower(0);
    await pressE();
    let s = await state();
    check(s.deck && Math.abs(s.py - T[0].roofY) < 0.5, `lift up: on the roof deck (y ${s.py.toFixed(1)}, roof ${T[0].roofY.toFixed(1)})`);
    await key('KeyW', 2500);
    s = await state();
    const d = T[0].deck;
    check(s.deck && Math.abs(s.py - T[0].roofY) < 0.5 && s.px >= d.x0 && s.px <= d.x1 && s.pz >= d.z0 && s.pz <= d.z1, 'walking on the roof stays on the deck');
    await shot('on-roof');
    if (only.includes('lift')) {
      await ev('player:teleport', { x: T[0].roof.x, z: T[0].roof.z, heading: 0, deck: T[0].deck });
      await sleep(400);
      await pressE();
      s = await state();
      check(!s.deck && s.py < 2, `lift down: back on the street (y ${s.py.toFixed(1)})`);
      await goTower(0); await pressE();
    }
  }

  // ---------------------------------------------------------------- steal
  if (only.includes('steal') || only.includes('fly')) {
    console.log('--- steal');
    const pad = T[0].pads[0];
    await ev('player:teleport', { x: pad.x + 4.5, z: pad.z, heading: -Math.PI / 2, deck: T[0].deck });
    await sleep(500);
    await pressE();
    const s = await state();
    check(s.mode === 'vehicle' && !!s.heli, 'got into the helicopter on the pad');
    check((await events('crime:committed')).some((c) => c.type === 'stealHelicopter'), 'taking a resident helicopter is a crime');
    await ev('wanted:clear');
  }

  // ---------------------------------------------------------------- fly
  if (only.includes('fly')) {
    console.log('--- fly');
    const fpsGround = await fps();
    await sleep(2500); // rotor spin-up
    const climbed = () => { const h = window.BC.helicopters.driving; return h && h.y - window.BC.world.heightAt(h.x, h.z) > 110; };
    const up = await holdUntil('Space', climbed, null, 90000);
    let s = await state();
    check(up, `took off and climbed to ${s.heli.alt.toFixed(0)} m above the ground`);
    await page.keyboard.down('KeyW');
    await sleep(5000);
    s = await state();
    await shot('flying-forward');
    check(s.heli.speed > 10 && s.heli.pitch > 0.05, `flies forward (${(s.heli.speed * 3.6).toFixed(0)} km/h, nose down ${s.heli.pitch.toFixed(2)})`);
    const h0 = await page.evaluate(() => window.BC.helicopters.driving.heading);
    await key('KeyD', 1500);
    const h1 = await page.evaluate(() => window.BC.helicopters.driving.heading);
    check(Math.abs(h1 - h0) > 0.3, `turns (D: ${(h1 - h0).toFixed(2)} rad)`);
    await sleep(4000);
    s = await state();
    const base = await page.evaluate(() => window.BC.quality.viewDistance);
    check(s.view > base * 1.3, `far view: ${base} → ${s.view.toFixed(0)} m, camera pull ${s.pull.toFixed(2)}`);
    check(await wait(() => window.BC.world.chunks.stats.simple > 0, null, 60000), 'far chunks are built simple');
    const fpsAir = await fps();
    s = await state();
    console.log(`  FPS (headless ${quality}, software GL): on the pad ${fpsGround.toFixed(1)}, flying high ${fpsAir.toFixed(1)} · chunks ${s.built} (${s.simple} simple) · view ${s.view.toFixed(0)} m`);
    check(fpsAir > fpsGround * 0.5, 'flying high costs less than half the frame rate (headless)');
    await page.keyboard.up('KeyW');
    await shot('far-view');
    // Police at 5 stars: their helicopter flies above him.
    await ev('wanted:set', { crimes: 300 }); // 5 stars + 150 more crimes = the police helicopter (owner rule 2026-12-09)
    const above = await wait(() => { const h = window.BC.debugPolice?.heli(); const p = window.BC.player.position; return h && h.alive && h.y > p.y + 5; }, null, 90000);
    check(above, 'the police helicopter (5 stars) comes and flies above the flying player');
    await shot('police-heli');
    await ev('wanted:clear');
    await sleep(500);
  }

  // ---------------------------------------------------------------- crash
  if (only.includes('crash')) {
    console.log('--- crash');
    const r = await page.evaluate(() => {
      // A tall city building with a clear 40 m run-up south of it, 20 m above the street, heading north.
      const g = window.BC, L = g.world.layout, top = g.helicopters.top;
      const list = [];
      for (const p of L.pieces) for (const b of p.content?.buildings || []) if (b.h > 35) list.push({ b, p });
      list.sort((a, b) => b.b.h - a.b.h);
      for (const { b, p } of list) {
        const x = (b.x0 + b.x1) / 2, y = p.y + 20;
        let clear = true;
        for (let d = 6; d <= 44 && clear; d += 2) for (const dx of [-4, 0, 4]) if (top(x + dx, b.z1 + d) > y - 3) clear = false;
        if (clear) return { x, z: b.z1 + 40, wall: b.z1, h: b.h, y };
      }
      return null;
    });
    if (!r) { check(false, 'found a tall building with a clear run-up'); } else {
    if (!(await state()).heli) await spawnAndBoard('skybird');
    await page.evaluate((r) => { const h = window.BC.helicopters.driving; h.place(r.x, r.y, r.z, Math.PI); h.grounded = false; h.rpm = 1; }, r);
    const hp0 = (await state()).heli.health;
    await page.evaluate(() => { window.__ev = window.__ev.filter((e) => e.n !== 'heli:crash'); });
    await page.keyboard.down('KeyW');
    const hit = await wait(() => window.__ev.some((e) => e.n === 'heli:crash'), null, 30000);
    await page.keyboard.up('KeyW');
    const s = await state();
    console.log(`  crash events: ${JSON.stringify(await events('heli:crash'))}`);
    check(hit && s.heli && s.heli.health < hp0, `crashed into a ${r.h.toFixed(0)} m building: health ${hp0} → ${s.heli ? s.heli.health.toFixed(0) : 'gone'}`);
    check(s.heli && s.heli.z > r.wall, `it did not fly through the wall (z ${s.heli?.z.toFixed(1)}, wall ${r.wall.toFixed(1)})`);
    await shot('crash');
    await page.evaluate(() => { const h = window.BC.helicopters.driving; if (h) h.health = h.T.health; });
    }
  }

  // ---------------------------------------------------------------- land
  if (only.includes('land')) {
    console.log('--- land on a helipad');
    if (!(await state()).heli) await spawnAndBoard('skybird');
    const t = T[1], pad = t.pads[1];
    await page.evaluate(({ pad, y }) => { const h = window.BC.helicopters.driving; h.place(pad.x, y, pad.z, pad.heading); h.grounded = false; h.rpm = 1; h.health = h.T.health; window.__ev = window.__ev.filter((e) => e.n !== 'heli:crash'); }, { pad, y: t.roofY + 30 });
    const down = await holdUntil('ShiftLeft', () => window.BC.helicopters.driving?.grounded, null, 60000);
    let s = await state();
    check((await events('heli:crash')).length === 0, 'a normal landing (holding down) is soft — no crash damage');
    check(down && Math.abs(s.heli.y - t.roofY) < 0.3, `landed on the ${t.id} helipad (y ${s.heli.y.toFixed(2)}, roof ${t.roofY.toFixed(2)})`);
    await shot('landed-pad');
    await sleep(500);
    await key('KeyE', 150); await sleep(800);
    s = await state();
    check(s.mode === 'onFoot' && s.deck && Math.abs(s.py - t.roofY) < 0.5, 'got out onto the roof deck');
    await sleep(3000);
    check((await state()).view === (await page.evaluate(() => window.BC.quality.viewDistance)), 'view distance back to normal');
    await ev('player:teleport', { x: t.roof.x, z: t.roof.z, heading: 0, deck: t.deck });
    await sleep(400); await pressE();
    s = await state();
    check(!s.deck && s.py < 2, 'took the lift down');
  }

  // ---------------------------------------------------------------- ground
  if (only.includes('ground')) {
    console.log('--- land on the ground');
    const spot = await page.evaluate(() => { const L = window.BC.world.layout, c = L.crossingCentre(6, 6); return { x: c.x, z: c.z + 30 }; });
    await ev('player:teleport', { x: spot.x + 5, z: spot.z, heading: 0 });
    const id = await page.evaluate((spot) => { const g = window.BC; return g.helicopters.spawn('rescue', { x: spot.x, y: g.world.heightAt(spot.x, spot.z) + 40, z: spot.z, heading: 0 }).id; }, spot);
    await sleep(400);
    check(await wait((id) => window.BC.helicopters.list.some((h) => h.id === id && h.grounded), id, 60000), 'an empty helicopter sinks down and stands on the road');
    await pressE(); await sleep(2500);
    await holdUntil('Space', () => { const h = window.BC.helicopters.driving; return h && h.y - window.BC.world.heightAt(h.x, h.z) > 15; }, null, 60000);
    await holdUntil('ShiftLeft', () => window.BC.helicopters.driving?.grounded, null, 60000);
    let s = await state();
    check(s.heli && s.heli.grounded && s.heli.alt < 0.9, `landed on the road (height above it ${s.heli?.alt.toFixed(2)} m)`);
    await sleep(600);
    await key('KeyE', 150); await sleep(800);
    s = await state();
    check(s.mode === 'onFoot' && !s.deck && s.py < 2, 'got out onto the street');
    await shot('landed-road');
  }

  // ---------------------------------------------------------------- buy
  if (only.includes('buy')) {
    console.log('--- buy');
    await ev('heli:grant', { type: 'executive' });
    check(await page.evaluate(() => window.BC.save.data.owned.helicopters.length) >= 1, 'bought helicopter saved (owned.helicopters)');
    await goTower(2);
    check(await wait(() => window.BC.helicopters.list.some((h) => h.tags.owned === 0 && !h.tags.moved), null, 20000), `his helicopter waits on pad 2 of ${T[2].id}`);
    check(await page.evaluate(() => !!window.BC.features.get('shops')?.spots?.find((s) => s.kind === 'helicopters')), 'the helicopter shop exists (on the map)');
  }

  if (problems.length) console.log('console errors:\n  ' + problems.join('\n  '));
  check(problems.length === 0, 'no console errors');
  await browser.close();
  server.close();
  console.log(fails.length ? `\n${fails.length} check(s) FAILED` : '\nall checks passed');
  process.exit(fails.length || problems.length ? 1 : 0);
})();
