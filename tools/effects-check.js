// Effects check (Roadmap 2 G4) — a tool for Claude sessions, not part of the game.
// Boots the game headless on each quality and checks + photographs the G4 effects:
//   size     the effects download nothing (no new asset ids, first play still under ~15 MB),
//            data/effects.json is loaded, assets/CREDITS.md says the effects are code-made
//   look     Low: no effect meshes at all (as before G4). Medium/High: moving clouds, birds by
//            day (gone at night and in the rain), car lights at night (flares, beams; none by
//            day), rain splashes + wet-road streaks only in the rain at night, the right counts
//   perf     FPS (3 s, software GL: compare only) + triangles / draw calls by day and at night
//            in the rain (all effects on) with the effect meshes' own share
//   photos   (--photos quality) the sky by day / at sunset / at night / in the rain, a wet road
//            at night with neon + lamp reflections, headlights + tail lights at night, birds by day
// Fails on any console error.
//
//   node tools/effects-check.js --three <dir of three@0.170.0> --out <folder>
//        [--qualities low,medium,high] [--photos medium] [--only size,look,perf,photos]

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = arg('out', path.join(ROOT, 'shots'));
const qualities = arg('qualities', 'low,medium,high').split(',');
const photoQuality = arg('photos', 'medium');
const only = arg('only', 'size,look,perf,photos').split(',');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json', '.svg': 'image/svg+xml' };
const SUB = '/shoumik--breaking--city';
const NAMES = ['sky-clouds', 'rain-splashes', 'wet-reflections', 'car-flares', 'car-beams', 'car-tail-pools', 'birds'];
const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const folderSize = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((s, d) => s + (d.isDirectory() ? folderSize(path.join(dir, d.name)) : fs.statSync(path.join(dir, d.name)).size), 0);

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

function sizeCheck() {
  const S = readJson('data/streaming.json'), A = readJson('data/assets.json').assets;
  const E = readJson('data/effects.json'), Q = readJson('data/quality.json').levels;
  check(['clouds', 'splashes', 'reflections', 'carLights', 'birds'].every((k) => E[k]), 'data/effects.json has clouds, splashes, reflections, carLights, birds');
  check(Object.keys(A).every((k) => !/effect|cloud|bird|splash/i.test(k)), 'no new asset files for the effects (all made in code)');
  for (const k of ['skyClouds', 'rainSplashes', 'wetReflections', 'carLights', 'carSpotLights', 'birds']) {
    check(Q.low[k] === 0 && Q.medium[k] != null && Q.high[k] != null, `quality key ${k}: low ${Q.low[k]} · medium ${Q.medium[k]} · high ${Q.high[k]}`);
  }
  check(fs.readFileSync(path.join(ROOT, 'assets/CREDITS.md'), 'utf8').includes('G4'), 'assets/CREDITS.md notes the G4 effects');
  const ids = (entry) => {
    if (entry.qualities && !entry.qualities.includes('medium')) return [];
    return entry.id.endsWith('*') ? Object.keys(A).filter((k) => k.startsWith(entry.id.slice(0, -1))) : [entry.id];
  };
  let bytes = 0;
  for (const b of new Set(S.boot.flatMap(ids))) { const f = A[b]?.url; if (f && fs.existsSync(path.join(ROOT, f))) bytes += fs.statSync(path.join(ROOT, f)).size; }
  const code = folderSize(path.join(ROOT, 'src')) + folderSize(path.join(ROOT, 'data')) + fs.statSync(path.join(ROOT, 'index.html')).size;
  const fx = folderSize(path.join(ROOT, 'src/features/effects')) + fs.statSync(path.join(ROOT, 'data/effects.json')).size;
  const mb = (bytes + code) / 1048576;
  check(mb < 15, `first play (Medium) under ~15 MB: ${mb.toFixed(1)} MB (effects code + data ${(fx / 1024).toFixed(0)} KB)`);
}

async function boot(browser, quality, problems, extra = '') {
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } });
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${quality}${extra}] ${m.text()}`); if (/effects:/.test(m.text())) console.log('  game:', m.text()); });
  page.on('pageerror', (e) => problems.push(`[${quality}${extra}] ${e.stack || e.message}`));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=12${extra}`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  await page.evaluate(() => { document.getElementById('ui').style.display = 'none'; const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; });
  return page;
}

/** Camera spots, worked out from the city layout inside the page. */
async function spots(page) {
  return page.evaluate(() => {
    const L = window.BC.world.layout;
    const K = { ROAD_EW: 1, BLOCK: 3 };
    // A busy shop street (Motijheel, else Old Dhaka): stand on the road, look along it.
    const pick = (id) => {
      const d = L.districts.findIndex((x) => x.id === id);
      const roads = L.pieces.filter((p) => p.kind === K.ROAD_EW && p.district === d && L.piece(p.i, p.j - 1)?.kind === K.BLOCK && L.piece(p.i, p.j + 1)?.kind === K.BLOCK);
      return roads[Math.floor(roads.length / 2)];
    };
    const r = pick('motijheel-central') || pick('old-dhaka');
    const zc = r.z + r.d / 2;
    return {
      road: { at: { x: r.x + 6, z: zc + r.d / 2 - 1 }, cam: { x: r.x + 2, y: 1.7, z: zc + 1.2 }, look: { x: r.x + 40, y: 0.6, z: zc - 0.5 } },
      // Above the roofs, looking over the city at the sky (the street canyon hides most of it).
      sky: { at: { x: r.x + 8, z: zc }, cam: { x: r.x + 2, y: 48, z: zc }, look: { x: r.x + 200, y: 75, z: zc - 60 } },
      cars: { x: r.x + 2, z: zc, d: r.d },
    };
  });
}

/** Everything around built, then freeze, update the effects and render from the camera. */
async function shoot(page, spot, hour, file, fpsSeconds = 0, prep = null) {
  return page.evaluate(async ({ spot, hour, fpsSeconds, prep, names }) => {
    const BC = window.BC;
    BC.setPaused('fxcheck', false);
    BC.player.position.x = spot.at.x; BC.player.position.z = spot.at.z;
    if (hour != null) BC.events.emit('time:set', { hour });
    await BC.world.buildAround(spot.at.x, spot.at.z);
    let fps = 0;
    if (fpsSeconds) {
      let frames = 0; const t0 = performance.now();
      await new Promise((r) => { const tick = () => { frames++; if (performance.now() - t0 < fpsSeconds * 1000) requestAnimationFrame(tick); else r(); }; requestAnimationFrame(tick); });
      fps = frames / ((performance.now() - t0) / 1000);
    } else await new Promise((r) => setTimeout(r, 700));
    BC.setPaused('fxcheck', true);
    BC.player.position.x = spot.at.x; BC.player.position.z = spot.at.z;
    await BC.world.buildAround(spot.at.x, spot.at.z);
    BC.world.update(0, { x: spot.at.x, z: spot.at.z });
    if (prep === 'birds' && BC.effects?.parts.birds) {
      // Look up at the first flock from where Shoumik stands.
      BC.effects.step(0.016);
      // Bring the first flock over the street and look up at it from the road.
      const f = BC.effects.parts.birds.flocks[0];
      const g = BC.world.heightAt(spot.cam.x, spot.cam.z);
      f.cx = spot.cam.x + 30; f.cz = spot.cam.z; f.y = 26; f.r = 14;
      BC.effects.step(0.016);
      BC.camera.position.set(spot.cam.x, g + 1.7, spot.cam.z);
      BC.camera.lookAt(f.cx, g + f.y, f.cz);
    } else {
      BC.camera.position.set(spot.cam.x, spot.cam.y, spot.cam.z);
      BC.camera.lookAt(spot.look.x, spot.look.y, spot.look.z);
    }
    BC.camera.updateMatrixWorld();
    BC.world.sky.update(BC.camera);
    for (let i = 0; i < 3; i++) BC.effects?.step(0.016);
    BC.graphics.update(0, { x: spot.at.x, z: spot.at.z });
    BC.graphics.render(0);
    const info = BC.renderer.info.render;
    const fx = {};
    BC.scene.traverse((o) => {
      if (!names.includes(o.name) || !o.visible) return;
      const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      fx[o.name] = Math.round(t * (o.isInstancedMesh ? o.count : 1));
    });
    return { fps, tris: info.triangles, calls: info.calls, fx, report: BC.effects ? BC.effects.report() : null };
  }, { spot, hour, fpsSeconds, prep, names: NAMES }).then(async (r) => {
    if (file) await page.screenshot({ path: path.join(outDir, `${file}.png`) });
    return r;
  });
}

/** Test cars on the road in front of the camera: two coming (headlights), one going away braking (tail lights). */
async function placeCars(page, c) {
  await page.evaluate((c) => {
    const BC = window.BC, f = BC.fleet;
    for (const v of [...f.vehicles]) if (Math.hypot(v.x - c.x, v.z - c.z) < 45) f.remove(v);
    const mk = (type, dx, dz, heading) => {
      const v = f.create(type, { x: c.x + dx, z: c.z + dz, heading });
      v.driver = 'test';           // "driven": lights on (nobody moves it while paused)
      v.place(v.x, v.z, heading, BC.world.heightAt(v.x, v.z));
      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.set(0, heading, 0);
      v.mesh.updateMatrix();
      v.mesh.visible = true;
      return v;
    };
    window.FXCARS = [mk('sedan', 20, -3, -Math.PI / 2), mk('bus', 42, -3, -Math.PI / 2), mk('cng', 12, 1.5, Math.PI / 2)];
    window.FXCARS[2].input.throttle = -1; window.FXCARS[2].forwardSpeed = 3; // braking: bright tail lights
  }, c);
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  if (only.includes('size')) sizeCheck();
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const problems = [];
  const table = [];
  for (const quality of qualities) {
    console.log(`\n=== ${quality}`);
    const page = await boot(browser, quality, problems);
    const S = await spots(page);
    const rich = quality !== 'low';
    if (only.includes('look')) {
      const day = await shoot(page, S.sky, 12, null);
      const night = await shoot(page, S.road, 21.5, null);
      if (!rich) {
        const any = await page.evaluate((names) => { let n = 0; window.BC.scene.traverse((o) => { if (names.includes(o.name)) n++; }); return n; }, NAMES);
        check(any === 0, `[low] no effect meshes in the scene (${any})`);
        check(Object.keys(day.report || {}).length === 0, `[low] no effects built (${Object.keys(day.report || {}).join(', ') || 'none'})`);
      } else {
        const Q = readJson('data/quality.json').levels[quality];
        check(day.report.clouds?.visible && day.report.clouds.octaves === Q.skyClouds, `[${quality}] clouds over the sky (${day.report.clouds?.octaves} noise layers)`);
        check(day.fx['sky-clouds'] > 0, `[${quality}] cloud layer drawn`);
        check(day.report.birds?.visible && day.report.birds.birds > 0, `[${quality}] birds fly by day (${day.report.birds?.birds} in ${day.report.birds?.flocks} flocks)`);
        check(!day.report.splashes?.visible && !day.report.reflections?.visible, `[${quality}] no splashes / wet streaks on a dry day`);
        check((day.report.carLights?.flares || 0) === 0, `[${quality}] no car lights by day (${day.report.carLights?.flares})`);
        check(!night.report.birds?.visible, `[${quality}] no birds at night`);
        await placeCars(page, S.cars);
        const lit = await shoot(page, S.road, 21.5, null);
        check(lit.report.carLights?.flares >= 6 && lit.report.carLights?.beams >= 2, `[${quality}] car lights at night (${lit.report.carLights?.vehicles} vehicles, ${lit.report.carLights?.flares} flares, ${lit.report.carLights?.beams} beams)`);
        check(lit.report.carLights?.spots === Q.carSpotLights, `[${quality}] real spot lights for the player's car: ${lit.report.carLights?.spots}`);
        check(!lit.report.reflections?.visible, `[${quality}] no wet streaks on a dry night`);
      }
    }
    if (only.includes('perf')) {
      table.push({ quality, name: 'day', ...(await shoot(page, S.road, 12, null, 3)) });
      table.push({ quality, name: 'night', ...(await shoot(page, S.road, 21.5, null, 3)) });
    }
    if (only.includes('photos') && quality === photoQuality) {
      await shoot(page, S.sky, 11, 'sky-day');
      await shoot(page, S.sky, 17.6, 'sky-sunset');
      await shoot(page, S.sky, 21.5, 'sky-night');
      await shoot(page, S.road, 12, 'birds-day', 0, 'birds');
      await placeCars(page, S.cars);
      await shoot(page, S.road, 21.5, 'headlights-night');
      await shoot(page, S.road, 12, 'road-day');
    }
    await page.close();
  }

  // Rain: a second boot with ?rain=1 per rich quality (splashes, wet streaks, no birds).
  for (const quality of qualities.filter((q) => q !== 'low' && (only.includes('look') || only.includes('perf') || (only.includes('photos') && q === photoQuality)))) {
    console.log(`\n=== ${quality} in the rain`);
    const page = await boot(browser, quality, problems, '&rain=1');
    const S = await spots(page);
    const Q = readJson('data/quality.json').levels[quality];
    if (only.includes('look')) {
      const night = await shoot(page, S.road, 21.5, null);
      check(night.report.splashes?.visible && night.fx['rain-splashes'] > 0, `[${quality}] rain splashes (${night.report.splashes?.count})`);
      check(night.report.reflections?.visible && night.report.reflections.streaks > 4, `[${quality}] wet-road streaks at night (${night.report.reflections?.streaks}: ${night.report.reflections?.lamps} lamps, ${night.report.reflections?.signs} signs)`);
      check(night.report.reflections?.streaks <= Q.wetReflections, `[${quality}] streaks within the quality limit (${Q.wetReflections})`);
      const day = await shoot(page, S.sky, 12, null);
      check(!day.report.birds?.visible, `[${quality}] no birds in the rain`);
      check(day.report.clouds?.cover > 0.8, `[${quality}] thick clouds in the rain (cover ${day.report.clouds?.cover.toFixed(2)})`);
    }
    if (only.includes('perf')) table.push({ quality, name: 'rain-night', ...(await shoot(page, S.road, 21.5, null, 3)) });
    if (only.includes('photos') && quality === photoQuality) {
      await shoot(page, S.road, 21.5, 'wet-road-night');
      await placeCars(page, S.cars);
      await shoot(page, S.road, 21.5, 'wet-road-night-cars');
      await shoot(page, S.road, 13, 'rain-day');
      await shoot(page, S.sky, 13, 'sky-rain');
    }
    await page.close();
  }
  // Low in the rain must look as before (no splashes / streaks).
  if (qualities.includes('low') && only.includes('look')) {
    const page = await boot(browser, 'low', problems, '&rain=1');
    const S = await spots(page);
    const r = await shoot(page, S.road, 21.5, 'low-rain-night');
    check(Object.keys(r.fx).length === 0, `[low] no effect meshes in the rain (${Object.keys(r.fx).join(', ') || 'none'})`);
    await page.close();
  }

  if (table.length) {
    console.log('\nquality  view        fps    tris   calls  effect tris');
    for (const t of table) {
      const fx = Object.values(t.fx).reduce((a, b) => a + b, 0);
      console.log(`${t.quality.padEnd(8)} ${t.name.padEnd(10)} ${t.fps.toFixed(1).padStart(5)} ${(t.tris / 1000).toFixed(0).padStart(6)}k ${String(t.calls).padStart(6)}  ${(fx / 1000).toFixed(1)}k ${JSON.stringify(t.fx)}`);
    }
  }
  if (problems.length) console.log('\nCONSOLE ERRORS:\n' + problems.join('\n'));
  const bad = problems.length || fails.length;
  console.log(bad ? 'EFFECTS CHECK FAILED' : 'EFFECTS CHECK PASSED');
  await browser.close();
  server.close();
  process.exit(bad ? 1 : 0);
})();
