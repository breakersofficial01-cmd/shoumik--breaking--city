// Building check (Roadmap 2, G2) — a tool for Claude sessions, not part of the game.
// Checks the 3D kit buildings per district + rooftop details (src/world/kitBuildings/):
//   size      the kit packs are NOT in the first-play (boot) downloads; first play for Medium
//             stays under ~15 MB; every district's streaming groups exist in data/streaming.json
//   stream    (Medium/High) Shoumik's start district gets its kit buildings by itself through the
//             normal streaming (no help from the tool)
//   districts for every district: kit buildings + roof details near Shoumik (none on Low),
//             triangle and draw-call counts, FPS over 3 s, photos by day, at night and from the street
//   doors     every S11 door that stands on a building wall (collision box) still has the DRAWN
//             wall there (a ray from 1.2 m in front hits a mesh within 0.3 m of the box) — doors on
//             kit buildings are counted; free-standing doors (no wall near, S11 rule) are skipped
// Fails on any console error.
//
//   node tools/building-check.js --three <dir of three@0.170.0> --out <folder>
//        [--qualities low,medium,high] [--photos medium] [--only size,stream,districts,doors]
// Exit code 1 on console errors or a failed check. Headless FPS is software rendering: compare
// qualities and before/after only, never with a phone.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = arg('out', path.join(ROOT, 'shots'));
const qualities = arg('qualities', 'low,medium,high').split(',');
const photoQualities = arg('photos', 'medium').split(',');
const only = arg('only', 'size,stream,districts,doors').split(',');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json' };
const SUB = '/shoumik--breaking--city';
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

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

const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };

function folderSize(dir) {
  let n = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    n += e.isDirectory() ? folderSize(f) : fs.statSync(f).size;
  }
  return n;
}

/** Static checks: first-play size, the packs stay out of boot, districts → streaming groups. */
function sizeCheck() {
  const S = readJson('data/streaming.json'), A = readJson('data/assets.json').assets, K = readJson('data/kitBuildings.json');
  const ids = (entry, q) => {
    if (entry.qualities && !entry.qualities.includes(q)) return [];
    return entry.id.endsWith('*') ? Object.keys(A).filter((k) => k.startsWith(entry.id.slice(0, -1))) : [entry.id];
  };
  const packIds = Object.values(K.packs);
  const boot = S.boot.flatMap((e) => ids(e, 'medium'));
  check(!boot.some((id) => packIds.includes(id)), 'kit building packs are not in the first-play (boot) list');
  let bytes = 0;
  for (const id of new Set(boot)) { const u = A[id]?.url; if (u && fs.existsSync(path.join(ROOT, u))) bytes += fs.statSync(path.join(ROOT, u)).size; }
  const code = folderSize(path.join(ROOT, 'src')) + folderSize(path.join(ROOT, 'data')) + fs.statSync(path.join(ROOT, 'index.html')).size;
  const mb = (bytes + code) / 1048576;
  console.log(`first play (Medium): boot assets ${(bytes / 1048576).toFixed(1)} MB + code/data ${(code / 1048576).toFixed(1)} MB = ${mb.toFixed(1)} MB (three.js from the CDN not counted)`);
  check(mb < 15, `first play under ~15 MB (${mb.toFixed(1)} MB)`);
  for (const p of packIds) {
    const u = A[p]?.url;
    const kb = u && fs.existsSync(path.join(ROOT, u)) ? fs.statSync(path.join(ROOT, u)).size / 1024 : 0;
    check(kb > 0, `${p} = ${u} (${kb.toFixed(0)} KB, streamed per district)`);
  }
  const groups = new Set(S.areas.map((a) => a.id));
  for (const [id, D] of Object.entries(K.districts)) {
    check(D.groups.length && D.groups.every((g) => groups.has(g)), `district ${id}: streaming groups ${D.groups.join(', ')}`);
  }
}

async function boot(browser, quality, problems) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } });
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`[${quality}] ${m.text()}`); if (/kit buildings/.test(m.text())) console.log('  game:', m.text()); });
  page.on('pageerror', (e) => problems.push(`[${quality}] ${e.stack || e.message}`));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=15`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  await page.evaluate(() => { document.getElementById('ui').style.display = 'none'; const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; });
  return page;
}

/** Shoumik to (x, z) at an hour; everything around is built. */
async function standAt(page, at, hour) {
  return page.evaluate(async ({ at, hour }) => {
    const BC = window.BC;
    BC.setPaused('bcheck', false);
    BC.player.position.x = at.x; BC.player.position.z = at.z;
    BC.events.emit('time:set', { hour });
    await BC.world.buildAround(at.x, at.z);
    BC.world.update(0, { x: at.x, z: at.z });
    return true;
  }, { at, hour });
}

/** Run 3 s (FPS), then freeze, render from a camera spot and count. */
async function measure(page, at, cam, look) {
  return page.evaluate(async ({ at, cam, look }) => {
    const BC = window.BC;
    let frames = 0; const t0 = performance.now();
    await new Promise((r) => { const tick = () => { frames++; if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else r(); }; requestAnimationFrame(tick); });
    const fps = frames / ((performance.now() - t0) / 1000);
    BC.setPaused('bcheck', true);
    BC.player.position.x = at.x; BC.player.position.z = at.z;
    await BC.world.buildAround(at.x, at.z);
    BC.world.update(0, { x: at.x, z: at.z });
    BC.camera.position.set(cam.x, cam.y, cam.z);
    BC.camera.lookAt(look.x, look.y, look.z);
    BC.world.sky.update(BC.camera);
    BC.graphics.update(0, { x: at.x, z: at.z });
    BC.graphics.render(0);
    const info = BC.renderer.info.render;
    let kitTris = 0, roofTris = 0;
    for (const c of BC.world.chunks.chunks) {
      if (!c.node?.visible) continue;
      for (const o of c.node.children) {
        if (!o.visible || !o.userData.nearKit) continue;
        const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
        if (o.name === 'roof-details') roofTris += t; else kitTris += t;
      }
    }
    // Kit buildings near: the drawn roof must be at the building height (b.h), walls on the box.
    const THREE = await import('three');
    const meshes = [];
    BC.world.chunks.group.traverse((o) => { if (o.isMesh && o.name === 'kit-buildings' && o.visible && o.parent.visible) meshes.push(o); });
    let kitChecked = 0, wrongTop = 0;
    const ray = new THREE.Raycaster();
    for (const p of BC.world.layout.pieces) for (const b of p.content?.buildings || []) {
      if (!b.kitChoice || !b.kitChoice.entry.flat) continue;
      const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
      if (Math.hypot(x - at.x, z - at.z) > 90) continue;
      ray.set(new THREE.Vector3(x, 400, z), new THREE.Vector3(0, -1, 0));
      const h = ray.intersectObjects(meshes, false)[0];
      if (!h) continue;
      kitChecked++;
      if (h.point.y < p.y + b.h - 1.5) wrongTop++;
    }
    return { fps, tris: info.triangles, calls: info.calls, kitTris, roofTris, kitChecked, wrongTop };
  }, { at, cam, look });
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  if (only.includes('size')) sizeCheck();
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const problems = [];
  const table = [];
  const K = readJson('data/kitBuildings.json');
  const Dcfg = readJson('data/districts.json').districts;

  for (const quality of qualities) {
    console.log(`--- ${quality}`);
    const page = await boot(browser, quality, problems);
    const kitOn = quality !== 'low';

    if (only.includes('stream') && kitOn) {
      const start = await page.evaluate(() => { const p = window.BC.player.position; return window.BC.world.districtAt(p.x, p.z)?.id; });
      const ok = await page.waitForFunction((id) => window.BC.world.kit.ready.has(id), start, { timeout: 90000 }).then(() => true, () => false);
      check(ok, `[${quality}] start district ${start} streamed its kit models by itself`);
    }
    // Load every district now (the tool does not walk across the whole city).
    if (kitOn) {
      await page.evaluate(() => Promise.all(Object.keys(window.BC.world.kit.cfg.districts).map((id) => window.BC.world.kit.loadDistrict(id))));
      const r = await page.evaluate(() => window.BC.world.kit.report());
      check(r.withWalls === r.models, `[${quality}] every model has its tinted wall part (${r.withWalls}/${r.models})`);
      check(r.ready.length === Object.keys(K.districts).length, `[${quality}] all districts ready (${r.models} models, ${r.protected} protected poster spots)`);
    }

    if (only.includes('districts')) {
      for (const d of Dcfg) {
        const at = await page.evaluate((d) => {
          const c = window.BC.world.layout.crossingCentre(d.rect.col + Math.floor(d.rect.cols / 2), d.rect.row + Math.floor(d.rect.rows / 2));
          return { x: c.x, z: c.z };
        }, d);
        const cam = { x: at.x - 42, y: 22, z: at.z + 42 };
        const look = { x: at.x + 10, y: 6, z: at.z - 10 };
        await standAt(page, at, 15);
        const m = await measure(page, at, cam, look);
        table.push({ quality, district: d.id, ...m });
        console.log(`  ${d.id.padEnd(22)} fps ${m.fps.toFixed(1).padStart(5)}  tris ${(m.tris / 1000).toFixed(0).padStart(5)}k  calls ${String(m.calls).padStart(4)}  kit ${(m.kitTris / 1000).toFixed(0).padStart(4)}k  roofs ${(m.roofTris / 1000).toFixed(1)}k`);
        if (kitOn) {
          check(m.kitTris > 0, `[${quality}] ${d.id}: 3D kit buildings near Shoumik`);
          check(m.roofTris > 0, `[${quality}] ${d.id}: rooftop details near Shoumik`);
          check(m.wrongTop === 0, `[${quality}] ${d.id}: ${m.kitChecked} kit roofs at the building height (${m.wrongTop} wrong)`);
        } else check(m.kitTris === 0 && m.roofTris === 0, `[${quality}] ${d.id}: code-built only (no kit, no roof details)`);
        if (photoQualities.includes(quality)) {
          await page.screenshot({ path: path.join(outDir, `${quality}-${d.id}-day.png`) });
          await standAt(page, at, 21.5);
          await measure(page, at, cam, look);
          await page.screenshot({ path: path.join(outDir, `${quality}-${d.id}-night.png`) });
          await standAt(page, at, 15);
          await measure(page, at, { x: at.x - 14, y: 2.2, z: at.z + 9 }, { x: at.x + 30, y: 9, z: at.z - 20 });
          await page.screenshot({ path: path.join(outDir, `${quality}-${d.id}-street.png`) });
        }
      }
    }

    if (only.includes('doors') && kitOn) {
      const doors = await page.evaluate(() => (window.BC.interiors?.doors || []).map((d) => ({ id: d.id, x: d.x, z: d.z, nx: d.nx, nz: d.nz, y: d.y })));
      let onKit = 0, free = 0;
      const bad = [];
      for (const d of doors) {
        await standAt(page, { x: d.x + d.nx * 3, z: d.z + d.nz * 3 }, 15);
        const r = await page.evaluate(async (d) => {
          const BC = window.BC;
          const THREE = await import('three');
          const { COLLIDE } = await import('./src/world/collision.js');
          BC.world.update(0, { x: d.x, z: d.z });
          const ox = d.x + d.nx * 1.2, oz = d.z + d.nz * 1.2;
          // The wall the door was put on (collision box); none = a free-standing door (S11 rule).
          const wall = BC.world.collision.raycast(ox, oz, -d.nx, -d.nz, 3, COLLIDE.CAMERA);
          if (wall >= 2.99) return { free: true };
          const meshes = [];
          BC.world.root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && !o.userData.nearFadeProp) meshes.push(o); });
          const ray = new THREE.Raycaster(new THREE.Vector3(ox, d.y + 1.2, oz), new THREE.Vector3(-d.nx, 0, -d.nz), 0, 4);
          const hit = ray.intersectObjects(meshes, false)[0];
          return { wall, dist: hit ? hit.distance : null, mesh: hit?.object.name || '' };
        }, d);
        if (r.free) { free++; continue; }
        if (r.mesh === 'kit-buildings') onKit++;
        const ok = r.dist !== null && Math.abs(r.dist - r.wall) <= 0.3;
        if (!ok) bad.push(`${d.id} (${r.dist === null ? 'no wall' : r.dist.toFixed(2) + ' m'} vs box ${r.wall.toFixed(2)} m ${r.mesh})`);
      }
      check(bad.length === 0, `[${quality}] all ${doors.length} doors on a building wall sit on the drawn wall (${onKit} on kit buildings, ${free} free-standing as before)${bad.length ? ': ' + bad.join(', ') : ''}`);
    }
    await page.close();
  }

  if (table.length) {
    console.log('\nquality  district                 fps    tris   calls  kit-tris roof-tris');
    for (const r of table) console.log(`${r.quality.padEnd(8)} ${r.district.padEnd(22)} ${r.fps.toFixed(1).padStart(5)} ${(r.tris / 1000).toFixed(0).padStart(6)}k ${String(r.calls).padStart(6)} ${(r.kitTris / 1000).toFixed(0).padStart(7)}k ${(r.roofTris / 1000).toFixed(1).padStart(7)}k`);
    fs.writeFileSync(path.join(outDir, 'building-check.json'), JSON.stringify(table, null, 2));
  }
  if (problems.length) console.log('CONSOLE ERRORS:\n' + problems.join('\n'));
  console.log(problems.length || fails.length ? 'BUILDING CHECK FAILED' : 'BUILDING CHECK PASSED');
  await browser.close();
  server.close();
  process.exit(problems.length || fails.length ? 1 : 0);
})();
