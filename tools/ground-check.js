// Ground + water look check (Roadmap 2 G3) — a tool for Claude sessions, not part of the game.
// Boots the game headless on each quality and checks + photographs the new ground look:
//   size     park models (assets/nature/parks.glb) are streamed (not in the first play, which
//            stays under ~15 MB), registered in data/assets.json and credited in assets/CREDITS.md
//   look     per quality: Low has none of the new meshes and the plain water; Medium/High have
//            road marks, painted kerbs, lake railings, the rich water, and park plants that arrive
//            by themselves through the streaming; puddles are hidden while dry
//   perf     FPS (3 s, software GL: compare only) + triangles / draw calls at a road, a lake,
//            the river and a park, with the share of the G3 meshes
//   photos   (--photos quality) road, kerb corner, Dhanmondi Lake walkway, Hatirjheel, the
//            Buriganga, a park and a flower bed — by day, at night and in the rain (rain = a
//            second boot with ?rain=1, which also checks that the puddles show)
// Fails on any console error.
//
//   node tools/ground-check.js --three <dir of three@0.170.0> --out <folder>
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
  const S = readJson('data/streaming.json'), A = readJson('data/assets.json').assets, G = readJson('data/ground.json');
  const id = G.parks.models;
  const ids = (entry, q) => {
    if (entry.qualities && !entry.qualities.includes(q)) return [];
    return entry.id.endsWith('*') ? Object.keys(A).filter((k) => k.startsWith(entry.id.slice(0, -1))) : [entry.id];
  };
  const boot = S.boot.flatMap((e) => ids(e, 'medium'));
  check(!boot.includes(id), `${id} is not in the first-play (boot) list`);
  const group = S.areas.find((a) => a.assets.some((e) => (e.id || e) === id));
  check(!!group, `${id} streams with area group '${group?.id}'`);
  const u = A[id]?.url;
  const kb = u && fs.existsSync(path.join(ROOT, u)) ? fs.statSync(path.join(ROOT, u)).size / 1024 : 0;
  check(kb > 0 && kb < 200, `${id} = ${u} (${kb.toFixed(0)} KB)`);
  const head = u ? fs.readFileSync(path.join(ROOT, u)).toString('latin1', 0, 4000) : '';
  check(head.includes('EXT_meshopt_compression'), `${u} is meshopt-compressed`);
  check(fs.readFileSync(path.join(ROOT, 'assets/CREDITS.md'), 'utf8').includes('assets/nature/parks.glb'), 'parks.glb is credited in assets/CREDITS.md');
  let bytes = 0;
  for (const b of new Set(boot)) { const f = A[b]?.url; if (f && fs.existsSync(path.join(ROOT, f))) bytes += fs.statSync(path.join(ROOT, f)).size; }
  const code = folderSize(path.join(ROOT, 'src')) + folderSize(path.join(ROOT, 'data')) + fs.statSync(path.join(ROOT, 'index.html')).size;
  const mb = (bytes + code) / 1048576;
  check(mb < 15, `first play (Medium) under ~15 MB: ${mb.toFixed(1)} MB (boot ${(bytes / 1048576).toFixed(1)} + code/data ${(code / 1048576).toFixed(1)})`);
}

async function boot(browser, quality, problems, extra = '') {
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } });
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${quality}${extra}] ${m.text()}`); if (/ground look/.test(m.text())) console.log('  game:', m.text()); });
  page.on('pageerror', (e) => problems.push(`[${quality}${extra}] ${e.stack || e.message}`));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=15${extra}`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  await page.evaluate(() => { document.getElementById('ui').style.display = 'none'; const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; });
  return page;
}

/** Camera spots, worked out from the city layout inside the page. */
async function spots(page) {
  return page.evaluate(() => {
    const L = window.BC.world.layout;
    const K = { ROAD_EW: 1, BLOCK: 3, WATER: 4, PARK: 5 };
    const P = L.pieces;
    const out = {};
    // A road in Old Dhaka (most wear), looking along it towards the next crossing.
    const od = L.districts.findIndex((d) => d.id === 'old-dhaka');
    const roads = P.filter((p) => p.kind === K.ROAD_EW && p.district === od && L.piece(p.i, p.j - 1)?.kind === K.BLOCK && L.piece(p.i, p.j + 1)?.kind === K.BLOCK);
    const r = roads[Math.floor(roads.length / 2)];
    out.road = { at: { x: r.x + 10, z: r.z + r.d / 2 }, cam: { x: r.x + 4, y: 2.1, z: r.z + r.d / 2 + 2.5 }, look: { x: r.x + 30, y: 0.2, z: r.z + r.d / 2 - 1 } };
    // The kerb at the corner of the block south of that road.
    const b = L.piece(r.i, r.j + 1);
    out.kerb = { at: { x: b.x - 4, z: b.z - 4 }, cam: { x: b.x - 5.5, y: 1.4, z: b.z - 5 }, look: { x: b.x + 4, y: 0, z: b.z + 0.5 } };
    /** A walkway strip of this lake (G3; on Low the plan exists too): stand on it, look along the bank. */
    const bank = (areaId) => {
      const strips = P.filter((p) => p.kind === K.WATER && p.area?.id === areaId && p.walkStrips).flatMap((p) => p.walkStrips)
        .filter((r) => Math.max(r.x1 - r.x0, r.z1 - r.z0) > 40);
      const r = strips[Math.floor(strips.length / 2)];
      if (!r) return null;
      const alongX = r.nz !== 0, mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
      const ax = alongX ? 1 : 0, az = alongX ? 0 : 1, wx = -r.nx, wz = -r.nz; // along / into the lake
      return {
        at: { x: mx, z: mz },
        cam: { x: mx - ax * 12 - wx * 0.6, y: 1.8, z: mz - az * 12 - wz * 0.6 },
        look: { x: mx + ax * 10 + wx * 4, y: 0.1, z: mz + az * 10 + wz * 4 },
        wide: { cam: { x: mx - ax * 20 + r.nx * 10, y: 9, z: mz - az * 20 + r.nz * 10 }, look: { x: mx + ax * 12 + wx * 30, y: -0.4, z: mz + az * 12 + wz * 30 } },
      };
    };
    out.lake = bank('dhanmondi-lake');
    out.hatirjheel = bank('hatirjheel');
    // The Buriganga: the south edge of the last road row (the river bank).
    const south = P.filter((p) => p.j === L.nJ - 1 && p.kind === K.ROAD_EW);
    const s = south[Math.floor(south.length / 3)];
    if (s) {
      const ez = s.z + s.d, ex = s.x + s.w / 2;
      out.river = { at: { x: ex, z: ez - 1.5 }, cam: { x: ex - 14, y: 2.2, z: ez - 2.4 }, look: { x: ex + 10, y: -0.2, z: ez + 6 },
        wide: { cam: { x: ex - 25, y: 10, z: ez - 8 }, look: { x: ex + 20, y: -0.4, z: ez + 60 } } };
    }
    // A park: the middle of Suhrawardy Udyan.
    const parks = P.filter((p) => p.kind === K.PARK && p.area?.id === 'suhrawardy-udyan' && (p.i & 1) && (p.j & 1));
    const pk = parks[0] || P.find((p) => p.kind === K.PARK);
    const cx = pk.x + pk.w / 2, cz = pk.z + pk.d / 2;
    out.park = { at: { x: cx, z: cz }, cam: { x: cx - 12, y: 2.4, z: cz + 12 }, look: { x: cx + 4, y: 0, z: cz - 4 }, piece: [pk.i, pk.j] };
    return out;
  });
}

/** Shoumik to a spot, everything around built, then freeze and render from the camera. */
async function shoot(page, spot, view, hour, file, fpsSeconds = 0) {
  return page.evaluate(async ({ spot, view, hour, fpsSeconds }) => {
    const BC = window.BC;
    BC.setPaused('gcheck', false);
    BC.player.position.x = spot.at.x; BC.player.position.z = spot.at.z;
    if (hour != null) BC.events.emit('time:set', { hour });
    await BC.world.buildAround(spot.at.x, spot.at.z);
    let fps = 0;
    if (fpsSeconds) {
      let frames = 0; const t0 = performance.now();
      await new Promise((r) => { const tick = () => { frames++; if (performance.now() - t0 < fpsSeconds * 1000) requestAnimationFrame(tick); else r(); }; requestAnimationFrame(tick); });
      fps = frames / ((performance.now() - t0) / 1000);
    } else await new Promise((r) => setTimeout(r, 700));
    BC.setPaused('gcheck', true);
    BC.player.position.x = spot.at.x; BC.player.position.z = spot.at.z;
    await BC.world.buildAround(spot.at.x, spot.at.z);
    BC.world.update(0, { x: spot.at.x, z: spot.at.z });
    BC.camera.position.set(view.cam.x, view.cam.y, view.cam.z);
    BC.camera.lookAt(view.look.x, view.look.y, view.look.z);
    BC.world.sky.update(BC.camera);
    BC.graphics.update(0, { x: spot.at.x, z: spot.at.z });
    BC.graphics.render(0);
    const info = BC.renderer.info.render;
    // Triangles of the G3 meshes in visible chunks (instanced = model × copies).
    const g3 = { decals: 0, puddles: 0, rails: 0, plants: 0, plantCopies: 0 };
    for (const c of BC.world.chunks.chunks) {
      if (!c.node?.visible) continue;
      for (const o of c.node.children) {
        if (!o.visible || !o.geometry) continue;
        const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
        if (o.name === 'ground-decals') g3.decals += t;
        else if (o.name === 'ground-puddles') g3.puddles += t;
        else if (o.name === 'lake-railings') g3.rails += t;
        else if (o.name.startsWith('park-')) { g3.plants += t * o.count; g3.plantCopies += o.count; }
      }
    }
    return { fps, tris: info.triangles, calls: info.calls, g3, water: BC.world.water.mesh.material.name || 'water',
      puddles: BC.world.groundLook ? BC.world.groundLook.report().puddleOpacity : -1 };
  }, { spot, view: view || spot, hour, fpsSeconds }).then(async (r) => {
    if (file) await page.screenshot({ path: path.join(outDir, `${file}.png`) });
    return r;
  });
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
      const w = await page.evaluate(() => ({ name: window.BC.world.water.mesh.material.name, gl: !!window.BC.world.groundLook }));
      check(w.gl, `[${quality}] ground look exists`);
      check(rich ? w.name === 'water-rich' : w.name !== 'water-rich', `[${quality}] water material: ${w.name || 'plain'}`);
      const lake = await shoot(page, S.lake, null, 15, null);
      if (rich) {
        check(lake.g3.decals > 0, `[${quality}] road marks / kerb paint / walkway pavers drawn (${Math.round(lake.g3.decals)} tris)`);
        check(lake.g3.rails > 0, `[${quality}] lake railings drawn (${Math.round(lake.g3.rails)} tris)`);
        check(lake.puddles === 0, `[${quality}] puddles hidden while dry (opacity ${lake.puddles})`);
        // Plants come by themselves through the normal streaming (group 'parks').
        await page.evaluate(() => window.BC.setPaused('gcheck', false)); // streaming runs in the game loop
        const ok = await page.waitForFunction(() => window.BC.world.groundLook.models, null, { timeout: 120000 }).then(() => true, () => false);
        check(ok, `[${quality}] park models streamed by themselves`);
        const park = await shoot(page, S.park, null, 15, null);
        check(park.g3.plantCopies > 200, `[${quality}] park plants planted (${park.g3.plantCopies} copies, ${Math.round(park.g3.plants / 1000)}k tris)`);
        const lilies = await page.evaluate(() => window.BC.world.layout.pieces.reduce((s, p) => s + ((p.groundPlants?.lily?.length || 0) + (p.groundPlants?.lilySmall?.length || 0)), 0));
        check(lilies > 0, `[${quality}] lilies planned on the lakes (${lilies})`);
      } else {
        const sum = lake.g3.decals + lake.g3.rails + lake.g3.plants + lake.g3.puddles;
        check(sum === 0, `[${quality}] no new ground meshes on Low (${sum} tris)`);
      }
    }
    if (only.includes('perf')) {
      for (const name of ['road', 'lake', 'river', 'park']) {
        if (!S[name]) continue;
        const m = await shoot(page, S[name], null, 15, null, 3);
        table.push({ quality, name, ...m });
      }
    }
    if (only.includes('photos') && quality === photoQuality) {
      for (const [name, hour] of [['day', 15], ['night', 21.5]]) {
        await shoot(page, S.road, null, hour, `road-${name}`);
        await shoot(page, S.kerb, null, hour, `kerb-${name}`);
        await shoot(page, S.lake, null, hour, `lake-${name}`);
        await shoot(page, S.lake, S.lake.wide, hour, `lake-wide-${name}`);
        if (S.hatirjheel) await shoot(page, S.hatirjheel, S.hatirjheel.wide, hour, `hatirjheel-${name}`);
        if (S.river) await shoot(page, S.river, S.river.wide, hour, `river-${name}`);
        await shoot(page, S.park, null, hour, `park-${name}`);
      }
      // A flower bed close up.
      const bed = await page.evaluate(([i, j]) => {
        const p = window.BC.world.layout.piece(i, j);
        const f = Object.entries(p.groundPlants || {}).filter(([k]) => k.startsWith('flower')).flatMap(([, v]) => v);
        return f.length ? { x: f[0].x, z: f[0].z } : null;
      }, S.park.piece);
      if (bed) await shoot(page, { at: { x: bed.x + 2, z: bed.z + 2 }, cam: { x: bed.x + 3.2, y: 1.3, z: bed.z + 3.2 }, look: { x: bed.x, y: 0.1, z: bed.z } }, null, 15, 'flowers-day');
    }
    await page.close();
  }

  if (only.includes('photos')) {
    console.log(`\n=== ${photoQuality} in the rain`);
    const page = await boot(browser, photoQuality, problems, '&rain=1');
    const S = await spots(page);
    const r = await shoot(page, S.road, null, 15, 'road-rain');
    if (photoQuality !== 'low') {
      check(r.puddles > 0.5, `[${photoQuality}] puddles show in the rain (opacity ${r.puddles})`);
      check(r.g3.puddles > 0, `[${photoQuality}] puddle meshes drawn (${Math.round(r.g3.puddles)} tris)`);
    }
    await shoot(page, S.road, null, 21.5, 'road-rain-night');
    await shoot(page, S.lake, S.lake.wide, 15, 'lake-rain');
    await shoot(page, S.park, null, 15, 'park-rain');
    await page.close();
  }

  if (table.length) {
    console.log('\nquality  spot     fps    tris   calls  decals  rails  plants(copies)  water');
    for (const t of table) {
      console.log(`${t.quality.padEnd(8)} ${t.name.padEnd(7)} ${t.fps.toFixed(1).padStart(5)} ${(t.tris / 1000).toFixed(0).padStart(6)}k ${String(t.calls).padStart(6)} ${(t.g3.decals / 1000).toFixed(1).padStart(6)}k ${(t.g3.rails / 1000).toFixed(1).padStart(5)}k ${(t.g3.plants / 1000).toFixed(0).padStart(6)}k (${t.g3.plantCopies})  ${t.water}`);
    }
  }
  if (problems.length) console.log('\nCONSOLE ERRORS:\n' + problems.join('\n'));
  const bad = problems.length || fails.length;
  console.log(bad ? 'GROUND CHECK FAILED' : 'GROUND CHECK PASSED');
  await browser.close();
  server.close();
  process.exit(bad ? 1 : 0);
})();
