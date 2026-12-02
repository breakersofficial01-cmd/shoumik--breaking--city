// Vehicle ground + wall check for Claude sessions (not part of the game). 2026-12-02 owner bug:
// cars sank into the road on hills, into the railway bed, and stood / drove inside bridge walls.
// Boots the game headless and checks:
//   1. highways: the ground is level across the drawn road (outer lanes = centre line height)
//   2. railway: the ballast bed is part of the ground (a car on the track sits on the sleepers),
//      and cars still drive over it where a highway crosses
//   3. bridge: a car driven into the Hatirjheel bridge wall stops at the wall's face
//   4. bridge: parked-car spots (kerbSegment) keep every type inside the wall
// Fails on any console error or a failed check. Screenshots with --out.
//
//   node tools/vehicle-ground-check.js --three <dir of three@0.170.0> [--out <folder>]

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
const outDir = arg('out', null);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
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
  await new Promise((r) => server.listen(0, r));
  if (outDir) fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 915, height: 412 } });
  const problems = [];
  const fails = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  const shot = async (name) => { if (outDir) await page.screenshot({ path: path.join(outDir, `${name}.png`) }); };
  const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) fails.push(text); };
  const wait = (ms) => page.waitForTimeout(ms);
  const tp = (x, z) => page.evaluate(([x, z]) => { const b = window.BC, p = b.player; p.position.x = x; p.position.z = z; b.cameraRig.setTarget(p, 'onFoot', true); }, [x, z]);

  try {
    await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=medium`);
    await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 90000 });
    await wait(1500);

    // 1. Highways level across.
    const hw = await page.evaluate(() => {
      const w = window.BC.world, f = w.terrain.field, half = f.roadHalf - 1;
      let worst = 0, where = '';
      for (const h of f.highways) {
        for (let i = 1; i < h.pts.length; i++) {
          const [ax, az] = h.pts[i - 1], [bx, bz] = h.pts[i];
          const L = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / L, fz = (bz - az) / L;
          for (let s = 0; s < L; s += 2) {
            const x = ax + fx * s, z = az + fz * s;
            if (f.inCity(x, z) || f.deckAt(x, z) !== null) continue;
            const c = f.groundAt(x, z);
            for (const o of [-half, half]) {
              const d = Math.abs(w.terrain.heightAt(x + fz * o, z - fx * o) - c); // the land (railway crossings stand up)
              if (d > worst) { worst = d; where = `${h.id} @ ${x | 0}, ${z | 0}`; }
            }
          }
        }
      }
      return { worst, where };
    });
    check(hw.worst < 0.25, `highways level across the road (worst ${hw.worst.toFixed(2)} m, ${hw.where})`);

    // 2. Railway bed is ground.
    const rail = await page.evaluate(() => {
      const b = window.BC, rl = b.world.landmarks.railways[0];
      const s = rl.path.length * 0.55, p = rl.path.at(s, {});
      window.RP = p;
      return { x: p.x, z: p.z, sleepers: rl.heightAt(s) - rl.line.track.railHeight, ground: b.world.terrainAt(p.x, p.z) };
    });
    check(Math.abs(rail.ground - rail.sleepers) < 0.05, `railway bed is part of the ground (${rail.ground.toFixed(2)} m vs sleeper tops ${rail.sleepers.toFixed(2)} m)`);
    await tp(rail.x + 10, rail.z);
    await wait(2500);
    const railCar = await page.evaluate(() => {
      const b = window.BC, p = window.RP;
      const v = b.fleet.create('retro_sports', { x: p.x, z: p.z, heading: p.heading + 0.5, color: '#ffcc00' });
      window.RV = v;
      const g = b.world.terrainAt(p.x, p.z);
      b.cameraRig.target = null; b.camera.position.set(p.x + 7, g + 2.5, p.z + 5); b.camera.lookAt(p.x, g + 0.4, p.z);
      return { y: v.y, g };
    });
    check(Math.abs(railCar.y - railCar.g) < 0.05, `a car on the track sits on it (y ${railCar.y.toFixed(2)})`);
    await wait(600);
    await shot('rail-car');
    await page.evaluate(() => window.BC.fleet.remove(window.RV));

    // Level crossings: a car drives over the track where a highway crosses it (slow and fast).
    const cross = await page.evaluate(() => {
      const b = window.BC, w = b.world, f = w.terrain.field, rl = w.landmarks.railways[0];
      const out = [];
      for (const h of f.highways) {
        for (let i = 1; i < h.pts.length; i++) {
          const [ax, az] = h.pts[i - 1], [bx, bz] = h.pts[i];
          const L = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / L, fz = (bz - az) / L;
          for (let s = 0; s < L; s += 1) {
            const x = ax + fx * s, z = az + fz * s;
            if (f.inCity(x, z) || rl.bedAt(x, z) === -Infinity) continue;
            for (const speed of [3, 22]) {
              const v = b.fleet.create('sedan', { x: x - fx * 12, z: z - fz * 12, heading: Math.atan2(fx, fz) });
              v.driver = 'test'; v.launch(speed);
              const T = 24 / speed;
              for (let k = 0; k < T * 60; k++) { v.input.throttle = 0.3; b.fleet.physics.step(v, 1 / 60); }
              out.push({ hw: h.id, speed, passed: (v.x - x) * fx + (v.z - z) * fz > 3 });
              b.fleet.remove(v);
            }
            s += 30; // next crossing
          }
        }
      }
      return out;
    });
    const stuck = cross.filter((c) => !c.passed);
    check(cross.length > 0 && !stuck.length, `cars drive over the railway level crossings (${cross.length} runs${stuck.length ? `, stuck: ${stuck.map((c) => `${c.hw} at ${c.speed} m/s`).join(', ')}` : ''})`);

    // 3 + 4. Hatirjheel bridge (the western one: a north-south road piece with water both sides).
    const br = await page.evaluate(() => window.BC.world.landmarks.waterOf('hatirjheel').bridges.find((x) => !x.alongX));
    check(!!br, 'found the Hatirjheel bridge');
    const cx = (br.x0 + br.x1) / 2, cz = (br.z0 + br.z1) / 2;
    await tp(cx - 8, br.z1 + 40);
    await wait(3500);
    const wall = await page.evaluate(([cx, cz, br]) => {
      const b = window.BC, t = b.config.get('world').edges.railThickness;
      for (const v of [...b.fleet.vehicles]) if (Math.abs(v.x - cx) < 30 && Math.abs(v.z - cz) < 60) b.fleet.remove(v);
      const res = { faceE: br.x1 - t, faceW: br.x0 + t };
      for (const [name, x, h] of [['east', cx - 1, Math.PI / 2 - 0.3], ['west', cx + 1, -Math.PI / 2 + 0.3]]) {
        const v = b.fleet.create('sedan', { x, z: cz, heading: h });
        v.driver = 'test'; v.launch(14);
        let lo = 1e9, hi = -1e9;
        for (let i = 0; i < 120; i++) {
          v.input.throttle = 1;
          b.fleet.physics.step(v, 1 / 60);
          v.syncVisual(1 / 60, b.fleet.cfg.physics, 0);
          for (const c of v.circles) { hi = Math.max(hi, c.dyn.x + c.r); lo = Math.min(lo, c.dyn.x - c.r); }
        }
        res[name] = name === 'east' ? hi : lo;
        b.fleet.remove(v);
      }
      return res;
    }, [cx, cz, br]);
    check(wall.east <= wall.faceE + 0.02 && wall.west >= wall.faceW - 0.02, `a car driven into the bridge wall stops at it (reached ${wall.west.toFixed(2)} / ${wall.east.toFixed(2)}, wall faces ${wall.faceW.toFixed(2)} / ${wall.faceE.toFixed(2)})`);

    const parked = await page.evaluate(async ([cx, cz, br]) => {
      const b = window.BC, w = b.world, cfg = b.config.get('vehicles'), t = b.config.get('world').edges.railThickness;
      const { kerbSegment } = await import('./src/features/vehicles/parked.js');
      const s0 = w.roads.nearestSegment(cx + 5, cz);
      const bad = [];
      let n = 0;
      for (const type of Object.keys(cfg.types)) {
        for (const d of [0, 2]) {
          if (!w.roads.hasRoad(s0.c, s0.r, d)) continue;
          // the spot on the bridge piece itself
          const at = (len) => { const sg = w.roads.segment(s0.c, s0.r, d, 0); return Math.max(0, Math.min(len, Math.abs(cz - sg.az))); };
          const seg = kerbSegment(w, s0.c, s0.r, d, cfg.types[type], cfg.parked, at);
          const u = at(seg.len), x = seg.ax + seg.fx * u, z = seg.az + seg.fz * u;
          if (z < br.z0 || z > br.z1) continue;
          n++;
          const half = cfg.types[type].size[1] / 2;
          if (x - half < br.x0 + t || x + half > br.x1 - t) bad.push(`${type} d${d}`);
        }
      }
      // Show a few for the screenshot.
      for (const [type, frac] of [['sedan', 0.45], ['pickup', 0.6], ['bus', 0.3]]) {
        const seg = kerbSegment(w, s0.c, s0.r, 2, cfg.types[type], cfg.parked, (L) => L * frac);
        b.fleet.create(type, { x: seg.ax + seg.fx * seg.len * frac, z: seg.az + seg.fz * seg.len * frac, heading: seg.heading });
      }
      b.cameraRig.target = null; b.camera.position.set(cx + 17, 9, cz); b.camera.lookAt(cx + 2, 0, cz + 5);
      return { n, bad };
    }, [cx, cz, br]);
    check(parked.n > 0 && parked.bad.length === 0, `parked spots on the bridge stay inside the walls (${parked.n} checked${parked.bad.length ? `, outside: ${parked.bad.join(', ')}` : ''})`);
    await wait(600);
    await shot('bridge-parked');
  } catch (e) {
    fails.push(e.message);
    console.log('FAIL', e.message);
  }
  for (const p of problems) console.log('console error:', p);
  await browser.close();
  server.close();
  if (fails.length || problems.length) { console.log('VEHICLE GROUND CHECK FAILED'); process.exit(1); }
  console.log('VEHICLE GROUND CHECK PASSED');
})();
