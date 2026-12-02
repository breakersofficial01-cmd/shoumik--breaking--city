// Airport + planes check (Roadmap 2, Session 10) — a tool for Claude sessions, not part of the game.
// Boots the game headless and:
//   area     the airport and Sonali Town are NOT built at the start (first play stays small); near
//            the airport it is built (colliders, sky boxes for aircraft, parked planes, the plane
//            shop ring); both are on the map and the GPS draws a route there; photos of the
//            airport by day and night (runway lights) and of the terminal / hangars
//   steal    getting into a plane parked at a hangar that is not his = crime 'stealPlane' (2 stars)
//   fly      on the runway: throttle up (Shift) → speed → pull back (S) → airborne past take-off
//            speed; climb, turn (D) = bank + heading change, the far view grows (view distance,
//            simple chunks, chunks ahead first), FPS on the ground vs flying high
//   stall    throttle off + nose up → stall (HUD warning)
//   land     a gentle approach onto the runway → touch down without damage → brake (Ctrl + Space)
//            → E → on foot next to the plane
//   crash    flying into the terminal stops the plane and costs health
//   buy      the plane shop (ring at the hangars) → buy a Sparrow → it waits on the owned spot
//   flight   ticket ring at the terminal → fare paid → seated with other passengers → taxi, take-off,
//            climb (FPS in the air) → ⏩ to the gate at Sonali Town (built when near) → E → on foot
//            there; and the flight back to the airport
//   heli     a helicopter lands on the airport apron and he gets out
// and fails on any console error. Headless runs are slow-motion (software rendering), so FPS
// numbers are much lower than on a phone: compare them with each other, not with phone numbers.
//
//   node tools/airport-check.js --three <dir of three@0.170.0> --out <folder> [--quality medium] [--only area,steal,fly,stall,land,crash,buy,flight,heli]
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
const only = arg('only', 'area,steal,fly,stall,land,crash,buy,flight,heli').split(',');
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
  const fpsLog = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); if (/airport|planes/.test(m.text())) console.log('  game:', m.text()); });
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
  const holdUntil = async (codes, fn, a, timeout = 60000) => { for (const c of codes) await page.keyboard.down(c); const ok = await wait(fn, a, timeout); for (const c of codes) await page.keyboard.up(c); return ok; };
  const fps = () => page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(f); }));
  const logFps = async (what) => { const f = await fps(); fpsLog.push(`${what}: ${f.toFixed(1)}`); console.log(`  FPS ${what}: ${f.toFixed(1)}`); return f; };
  const state = () => page.evaluate(() => {
    const g = window.BC, pl = g.planes.driving, p = g.player.position;
    return {
      mode: g.player.mode, px: p.x, py: p.y, pz: p.z, cash: g.economy.getCash(), ride: !!g.ride,
      plane: pl && { x: pl.x, y: pl.y, z: pl.z, alt: pl.y - g.world.heightAt(pl.x, pl.z), speed: pl.speed, grounded: pl.grounded, health: pl.health, pitch: pl.pitch, roll: pl.roll, heading: pl.heading, throttle: pl.throttle, stalled: pl.stalled, type: pl.type },
      view: g.world.viewDistance, baseView: g.world.quality.viewDistance, simple: g.world.chunks.stats.simple, built: g.world.chunks.stats.built, pull: g.cameraRig.pull, detail: g.world.chunks.detail, lead: Math.hypot(g.world.chunks.lead.x, g.world.chunks.lead.z),
    };
  });
  await page.evaluate(() => {
    window.__ev = [];
    for (const n of ['toast:show', 'crime:committed', 'plane:entered', 'plane:exited', 'plane:crash', 'wanted:changed', 'airport:built', 'ride:boarded', 'ride:left', 'ride:paid', 'heli:exited']) {
      window.BC.events.on(n, (p) => window.__ev.push({ n, p: JSON.parse(JSON.stringify(p || {})) }));
    }
    const rig = window.BC.cameraRig, cam = window.BC.camera;
    const orig = rig.update.bind(rig);
    rig.update = (...a) => { orig(...a); const o = rig.lookOverride; if (o) { cam.position.set(o.x, o.y, o.z); cam.lookAt(o.tx, o.ty, o.tz); } };
  });
  const look = (o) => page.evaluate((o) => { window.BC.cameraRig.lookOverride = o; }, o);
  const events = (n) => page.evaluate((n) => window.__ev.filter((e) => e.n === n).map((e) => e.p), n);
  const pressE = async () => { await key('KeyE', 120); await sleep(1600); };
  const heal = () => page.evaluate(() => { const h = window.BC.player.health; if (h) h.value = h.max; window.BC.events.emit('wanted:clear'); });
  // Local airport / town metres → world (same as src/entities/aircraft/frame.js with angle 0).
  const P = await page.evaluate(() => {
    const f = window.BC.world.terrain.field;
    const pad = (id) => { const p = f.pads.find((x) => x.id === id); return { cx: p.cx, cz: p.cz, hx: (p.x1 - p.x0) / 2, hz: (p.z1 - p.z0) / 2 }; };
    const c = window.BC.config;
    return { airport: pad('airport'), town: pad('town'), A: c.get('airport'), prices: c.get('economy').prices.planes, fare: c.get('economy').fares.plane };
  });
  const W = (id, x, z) => ({ x: P[id].cx + x, z: P[id].cz + z });
  const tp = async (id, x, z, heading = 0) => { const w = W(id, x, z); await ev('player:teleport', { x: w.x, z: w.z, heading }); await sleep(500); };
  const spawnPlane = (type, id, x, z, heading, extra = {}) => page.evaluate(({ type, w, heading, extra }) => {
    const g = window.BC;
    const pl = g.planes.spawn(type, { x: w.x, z: w.z, heading });
    Object.assign(pl, extra);
    if (extra.y != null) pl.grounded = false;
    g.planes.enter(pl);
    return pl.id;
  }, { type, w: W(id, x, z), heading, extra });
  await page.evaluate(() => window.BC.economy.addCash(3000000));
  const R = P.A.airport.runway;

  // ---------------------------------------------------------------- area
  if (only.includes('area') || only.includes('steal')) {
    console.log('--- area');
    const at0 = await page.evaluate(() => window.BC.airport.report());
    check(at0.every((f) => !f.built), 'the airport and Sonali Town are not built at the start (first play stays small)');
    const blip = await page.evaluate(() => (window.BC.features.get('minimap')?.blips?.get('airports') || []).map((b) => b.label?.en));
    check(blip.length === 2, `both on the map (${blip.join(', ')})`);
    const route = await page.evaluate(({ x, z }) => { const mm = window.BC.features.get('minimap'); window.BC.events.emit('route:set', { x, z }); mm.route.recalc(); const n = mm.route.points.length; window.BC.events.emit('route:clear'); return n; }, W('airport', -P.airport.hx - 20, P.A.airport.fence.gate.z));
    check(route >= 2, `the GPS draws a route to the airport (${route} points)`);
    await tp('airport', -P.airport.hx - 30, P.A.airport.fence.gate.z, Math.PI / 2);
    check(await wait(() => window.BC.airport.report()[0].built, null, 60000), 'the airport is built when Shoumik comes near');
    const rep = await page.evaluate(() => window.BC.airport.report()[0]);
    check(rep.colliders > 50 && rep.sky > 50, `colliders ${rep.colliders}, sky boxes ${rep.sky}`);
    check(await wait(() => window.BC.planes.list.filter((p) => p.tags.resident).length >= 3, null, 20000), 'resident planes wait by the hangars');
    const shop = await page.evaluate(() => !!window.BC.features.get('shops').spots.find((s) => s.id === 'plane-shop'));
    check(shop, 'the plane shop ring is at the airport');
    const solid = await page.evaluate(({ w }) => window.BC.world.collision.isBlocked(w.x, w.z, 0.3), { w: W('airport', 140, 90) });
    check(solid, 'the terminal is solid');
    const topT = await page.evaluate(({ w }) => window.BC.planes.top(w.x, w.z), { w: W('airport', 140, 90) });
    check(topT > 14, `aircraft see the terminal's height (${topT.toFixed(1)} m)`);
    const c = W('airport', 0, 0);
    await look({ x: c.x - 230, y: 85, z: c.z + 215, tx: c.x, ty: 0, tz: c.z - 40 }); await sleep(4000); await shot('airport-day');
    const t = W('airport', 142, 150);
    await look({ x: t.x - 70, y: 22, z: t.z + 40, tx: t.x, ty: 8, tz: t.z - 50 }); await sleep(2500); await shot('terminal-day');
    const h = W('airport', -180, -40);
    await look({ x: h.x + 60, y: 24, z: h.z - 70, tx: h.x - 20, ty: 6, tz: h.z + 40 }); await sleep(2500); await shot('hangars-day');
    await ev('time:set', { hour: 21 }); await sleep(1500);
    const r0 = W('airport', R.x0 - 60, R.z);
    await look({ x: r0.x - 40, y: 30, z: r0.z + 20, tx: r0.x + 300, ty: 0, tz: r0.z }); await sleep(2500); await shot('runway-night');
    await look({ x: t.x - 70, y: 22, z: t.z + 40, tx: t.x, ty: 8, tz: t.z - 50 }); await sleep(2000); await shot('terminal-night');
    await ev('time:set', { hour: 12 }); await look(null);
    await logFps('airport, on foot (landside)');
  }

  // ---------------------------------------------------------------- steal
  if (only.includes('steal')) {
    console.log('--- steal');
    const sp = P.A.airport.parking[0];
    await tp('airport', sp.x + 6.5, sp.z, -Math.PI / 2);
    await pressE();
    let s = await state();
    check(s.mode === 'vehicle' && !!s.plane, `got into the ${s.plane?.type} by the hangar`);
    check((await events('crime:committed')).some((c) => c.type === 'stealPlane'), 'taking a resident plane is a crime');
    check((await events('wanted:changed')).some((w) => w.stars >= 2), 'wanted stars (2) for the plane theft');
    await ev('wanted:clear');
    await shot('in-plane');
    await key('KeyE', 120); await sleep(1500);
    s = await state();
    check(s.mode === 'onFoot', 'E while standing still = out of the plane');
  }

  // ---------------------------------------------------------------- fly
  if (['fly', 'stall'].some((x) => only.includes(x))) {
    console.log('--- fly');
    await tp('airport', R.x0 + 20, R.z + 30);
    await spawnPlane('sparrow', 'airport', R.x0 + 15, R.z, Math.PI / 2);
    await sleep(1500);
    const fpsGround = await logFps('plane on the runway');
    const fast = await holdUntil(['ShiftLeft'], () => { const p = window.BC.planes.driving; return p && p.speed > p.T.takeoffSpeed * 1.05; }, null, 120000);
    let s = await state();
    check(fast, `throttle up: rolling at ${(s.plane.speed * 3.6).toFixed(0)} km/h on the runway (throttle ${(s.plane.throttle * 100).toFixed(0)}%)`);
    check(s.plane.grounded, 'still on the wheels until the stick is pulled back');
    await page.keyboard.down('ShiftLeft');
    const off = await holdUntil(['KeyS'], () => { const p = window.BC.planes.driving; return p && !p.grounded && p.y - window.BC.world.heightAt(p.x, p.z) > 25; }, null, 90000);
    s = await state();
    check(off, `pulled back: airborne, ${s.plane.alt.toFixed(0)} m up, nose ${s.plane.pitch.toFixed(2)} rad`);
    await shot('takeoff');
    const high = await holdUntil(['KeyS'], () => { const p = window.BC.planes.driving; return p && p.y - window.BC.world.heightAt(p.x, p.z) > 140; }, null, 120000);
    s = await state();
    check(high, `climbed to ${s.plane.alt.toFixed(0)} m`);
    await sleep(4000);
    s = await state();
    check(s.view > s.baseView * 1.3 && s.pull > 1.2 && s.detail < 1 && s.lead > 20, `far view: ${s.baseView} → ${s.view.toFixed(0)} m, camera pull ${s.pull.toFixed(2)}, full detail share ${s.detail.toFixed(2)}, chunks ${s.lead.toFixed(0)} m ahead first`);
    const h0 = s.plane.heading;
    await page.keyboard.down('KeyD'); await sleep(2500);
    s = await state();
    check(s.plane.roll > 0.3, `banks right (${s.plane.roll.toFixed(2)} rad)`);
    await sleep(4000); await page.keyboard.up('KeyD');
    s = await state();
    const turned = Math.abs(Math.atan2(Math.sin(s.plane.heading - h0), Math.cos(s.plane.heading - h0)));
    check(turned > 0.5, `turned ${(turned * 57.3).toFixed(0)}° while banking`);
    await shot('flying-high');
    const fpsHigh = await logFps('plane flying high');
    s = await state();
    console.log(`  simple chunks ${s.simple} of ${s.built}, view ${s.view.toFixed(0)} m`);
    check(fpsHigh > fpsGround * 0.6, `flying high costs about the same as the ground (${fpsGround.toFixed(1)} → ${fpsHigh.toFixed(1)})`);
    await page.keyboard.up('ShiftLeft');
    if (only.includes('stall')) {
      console.log('--- stall');
      const stalled = await holdUntil(['ControlLeft', 'KeyS'], () => window.BC.planes.driving?.stalled, null, 120000);
      s = await state();
      check(stalled, `throttle off + nose up → STALL at ${(s.plane.speed * 3.6).toFixed(0)} km/h`);
      const hud = await page.evaluate(() => !document.querySelector('#plane-hud .plane-stall').hidden);
      check(hud, 'the HUD warns about the stall');
      await shot('stall');
    }
    await page.evaluate(() => { const g = window.BC; if (g.planes.driving) g.events.emit('vehicle:forceExit'); });
    await sleep(800);
    await heal();
  }

  // ---------------------------------------------------------------- land
  if (only.includes('land')) {
    console.log('--- land');
    await tp('airport', R.x0 - 300, R.z + 20);
    await spawnPlane('sparrow', 'airport', R.x0 - 260, R.z, Math.PI / 2, { y: 26, speed: 31, throttle: 0.35 });
    await sleep(400);
    const h0 = await page.evaluate(() => window.BC.planes.driving.health);
    // Throttle back, nose down until low over the runway, then let go: the landing assist settles it.
    await key('ControlLeft', 400);
    let landed = false;
    for (let i = 0; i < 400 && !landed; i++) {
      const s = await state();
      if (!s.plane) break;
      if (s.plane.grounded) { landed = true; break; }
      if (s.plane.alt > 9 && s.plane.pitch > -0.12) await key('KeyW', 100);
      else await sleep(150);
    }
    let s = await state();
    landed = landed || !!s.plane?.grounded;
    check(landed, `touched down at ${s.plane && (s.plane.speed * 3.6).toFixed(0)} km/h`);
    const onRunway = s.plane && Math.abs(s.plane.z - W('airport', 0, R.z).z) < R.width / 2;
    check(onRunway, 'on the runway');
    check(s.plane && s.plane.health >= h0 - 1, `a soft landing: no damage (${h0} → ${s.plane?.health.toFixed(0)})`);
    await shot('landed');
    const stopped = await holdUntil(['ControlLeft', 'Space'], () => window.BC.planes.driving?.speed < 1, null, 90000);
    check(stopped, 'brakes: stopped on the runway');
    await sleep(300);
    await key('KeyE', 120); await sleep(1500);
    s = await state();
    check(s.mode === 'onFoot', 'E = out of the plane, on foot next to it');
  }

  // ---------------------------------------------------------------- crash
  if (only.includes('crash')) {
    console.log('--- crash');
    const T = P.A.airport.terminal;
    await tp('airport', 140, 40);
    await spawnPlane('falcon', 'airport', 140, 30, 0, { y: 8, speed: 45, throttle: 0.8 });
    const crashed = await wait(() => window.__ev.some((e) => e.n === 'plane:crash'), null, 30000);
    const s = await state();
    check(crashed, 'flying into the terminal = a crash');
    check(!s.plane || s.plane.z < W('airport', 0, T.z0 + 2).z, 'it did not fly through the building');
    const crash = (await events('plane:crash'))[0];
    check(crash && crash.speed > 10, `crash damage (impact ${crash?.speed.toFixed(0)} m/s)`);
    await shot('crash');
    await sleep(6000);
    await page.evaluate(() => { const g = window.BC; if (g.player.mode !== 'onFoot') g.events.emit('vehicle:forceExit'); });
    await sleep(800);
    await heal();
  }

  // ---------------------------------------------------------------- buy
  if (only.includes('buy')) {
    console.log('--- buy');
    const at = P.A.airport.parking.find((p) => p.owned);
    const shop = await page.evaluate(() => { const s = window.BC.features.get('shops').spots.find((x) => x.id === 'plane-shop'); return { x: s.x, z: s.z }; });
    await ev('player:teleport', { x: shop.x, z: shop.z, heading: 0 });
    await sleep(800);
    const cash0 = (await state()).cash;
    await key('KeyE', 120); await sleep(800);
    const open = await page.evaluate(() => !!document.querySelector('.shop-panel [data-buy="sparrow"]'));
    check(open, 'the plane shop opens (E in the ring)');
    await shot('plane-shop');
    await page.click('.shop-panel [data-buy="sparrow"]').catch(() => {});
    await sleep(600);
    await page.keyboard.press('Escape'); await sleep(400);
    const s = await state();
    const owned = await page.evaluate(() => window.BC.save.data.owned.planes.length);
    check(owned >= 1 && cash0 - s.cash === P.prices.sparrow, `bought a Sparrow (paid ${cash0 - s.cash} Tk, owned planes ${owned})`);
    const w = W('airport', at.x, at.z);
    check(await wait(({ w }) => window.BC.planes.list.some((p) => p.tags.owned != null && Math.hypot(p.x - w.x, p.z - w.z) < 3), { w }, 20000), 'it waits on the owned spot by the hangars');
  }

  // ---------------------------------------------------------------- flight
  if (only.includes('flight')) {
    console.log('--- flight');
    const tk = P.A.airport.ticket;
    await tp('airport', tk[0], tk[1]);
    await wait(() => window.BC.airport.report()[0].built, null, 60000);
    await sleep(500);
    const cash0 = (await state()).cash;
    await pressE();
    let s = await state();
    check(s.ride, 'bought a ticket and boarded the airliner');
    check(cash0 - s.cash === P.fare, `fare paid: ${cash0 - s.cash} Tk`);
    const pax = await page.evaluate(() => { const r = window.BC.airport.ride; return r ? window.BC.airport.passengers.count(r.unit) : 0; });
    check(pax >= 3, `${pax} other passengers aboard`);
    await shot('flight-inside');
    const hudBn = await page.evaluate(() => document.querySelector('#ride-hud .rh-bn')?.textContent || '');
    check(/সোনালি/.test(hudBn), `ride HUD (Bangla first): next stop ${hudBn}`);
    check(await wait(() => ['taxi', 'roll'].includes(window.BC.airport.ride?.flight.phase), null, 60000), 'the airliner taxis to the runway');
    check(await wait(() => { const r = window.BC.airport.ride; return r && r.unit.y - window.BC.world.heightAt(r.unit.x, r.unit.z) > 40; }, null, 300000), 'took off and climbs');
    await page.click('#ride-hud [data-view]').catch(() => {});
    await sleep(2500);
    await shot('flight-outside');
    await logFps('passenger flight, climbing');
    await page.click('#ride-hud [data-skip]').catch(() => {});
    check(await wait(() => window.BC.airport.ride?.flight.arrived, null, 30000), '⏩ to the gate at Sonali Town');
    check(await wait(() => window.BC.airport.report()[1].built, null, 60000), 'Sonali Town is built when he gets there');
    await sleep(1500);
    await pressE();
    s = await state();
    const town = W('town', 0, 0);
    check(!s.ride && s.mode === 'onFoot' && Math.abs(s.px - town.x) < P.town.hx + 20 && Math.abs(s.pz - town.z) < P.town.hz + 30, 'got off at Sonali Town');
    const tc = W('town', -100, 20);
    await look({ x: tc.x + 160, y: 70, z: tc.z + 160, tx: tc.x - 40, ty: 0, tz: tc.z - 20 }); await sleep(2500); await shot('town-day'); await look(null);
    check(await wait(() => window.BC.planes.list.some((p) => p.tags.field === 'town'), null, 15000), 'a plane waits on the Sonali Town apron (fly back yourself)');
    // And back.
    const tt = P.A.town.ticket;
    await tp('town', tt[0], tt[1]);
    await pressE();
    s = await state();
    check(s.ride, 'boarded the flight back to the airport');
    await sleep(2000);
    await page.click('#ride-hud [data-skip]').catch(() => {});
    check(await wait(() => window.BC.airport.ride?.flight.arrived, null, 30000), 'arrived back at the airport');
    await sleep(1200);
    await pressE();
    s = await state();
    const exit = W('airport', tk[0], tk[1]);
    check(!s.ride && Math.hypot(s.px - exit.x, s.pz - exit.z) < 30, 'got off in front of the terminal');
  }

  // ---------------------------------------------------------------- heli
  if (only.includes('heli')) {
    console.log('--- heli');
    const H = P.A.airport.helipad;
    await tp('airport', H.x + 20, H.z);
    await page.evaluate(({ w }) => { const g = window.BC; const h = g.helicopters.spawn('skybird', { x: w.x, y: 18, z: w.z, heading: 0 }); g.helicopters.enter(h); }, { w: W('airport', H.x, H.z) });
    await sleep(2500);
    const down = await holdUntil(['ShiftLeft'], () => window.BC.helicopters.driving?.grounded, null, 60000);
    check(down, 'a helicopter lands on the airport apron');
    await sleep(500);
    await key('KeyE', 120); await sleep(1500);
    const mode = await page.evaluate(() => window.BC.player.mode);
    check(mode === 'onFoot', 'and he gets out there');
  }

  console.log(`FPS (${quality}, headless software rendering — compare only): ${fpsLog.join(' · ')}`);
  if (problems.length) { console.log('console errors:'); problems.forEach((p) => console.log('  ', p)); }
  await browser.close();
  server.close();
  if (problems.length || fails.length) { console.log(`AIRPORT CHECK FAILED (${fails.length} checks, ${problems.length} errors)`); process.exit(1); }
  console.log('AIRPORT CHECK PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
