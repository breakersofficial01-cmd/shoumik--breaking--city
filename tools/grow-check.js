// Roadmap 3 C3 check: Breaking City grew from 14 x 16 to 20 x 22 blocks (not part of the game).
//
//   node tools/grow-check.js --three <dir> [--out <folder>] [--baseline <file.json>] [--write <file.json>] [--root <repo>]
//
// It boots the game headless and takes a SNAPSHOT of where things are: every place, poster
// slot, bus stop, MRT / railway station, launch ghat, helipad tower, the airport fields, the
// cantonment, the sea, the countryside pads, the travel counters and a fingerprint of the
// buildings of the first city.
//   --write <file>     save the snapshot (run it once on the OLD version: --root <old checkout>)
//   --baseline <file>  compare with a saved snapshot: everything inside the first city must be
//                      exactly where it was; everything that was north of it must be 6 rows
//                      (576 m) further north, east of it 6 cols (576 m) further east.
// Then (new version) it checks the new districts (buildings, traffic, people, poster slots,
// reserved C4 plots), the MRT extension and the save version, and takes photos of each new
// district, the MRT north end, the moved airport and the big map (--out).
//
// The cloud sandbox cannot reach the three.js CDN: npm i three@0.170.0 somewhere and pass
// --three <that folder>/node_modules/three.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const ROOT = path.resolve(arg('root', path.join(__dirname, '..')));
const threeDir = arg('three', null);
const outDir = arg('out', null);
const writeFile = arg('write', null);
const baselineFile = arg('baseline', null);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const SUB = '/shoumik--breaking--city';
const SAVE_KEY = 'breakingCity.save.01700000000'; // the test account of ?autostart=1 (data/accounts.json)
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (!p.startsWith(SUB)) { res.writeHead(404); res.end('outside sub-path'); return; }
  p = p.slice(SUB.length) || '/';
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(path.join(ROOT, p), (err, data) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
});

// The first city in metres (14 x 16 blocks, pitch 96, road 14, centred on 0, 0) and the shift.
const FIRST = { x: (14 * 96 + 14) / 2, z: (16 * 96 + 14) / 2 };
const SHIFT = 6 * 96;
// (West of the city nothing moved: the city did not grow west, e.g. Sonali Town stays.)
// Only a baseline from before the grow (a smaller grid) expects the shift; a baseline from the
// same grid (e.g. main after C3) expects everything to stay exactly where it was.
const expectedMove = (p, grew) => (grew
  ? { x: p.x + (p.x > FIRST.x + 1 ? SHIFT : 0), z: p.z - (p.z < -FIRST.z - 1 && p.x > -FIRST.x ? SHIFT : 0) }
  : { x: p.x, z: p.z });

/** Runs in the page: where everything is. */
function snapshot() {
  const B = window.BC;
  const L = B.world.layout;
  const r2 = (v) => Math.round(v * 100) / 100;
  const out = { items: [] };
  const add = (group, id, x, z) => { if (Number.isFinite(x) && Number.isFinite(z)) out.items.push({ group, id, x: r2(x), z: r2(z) }); };
  out.grid = { cols: L.cols, rows: L.rows, minX: L.minX, minZ: L.minZ, maxX: L.maxX, maxZ: L.maxZ };
  for (const p of B.content.get('places')) { const c = L.crossingCentre(p.col, p.row); add('place', p.id, c.x, c.z); }
  for (const s of B.posters?.slots || []) add(`poster:${s.kind}`, `${s.kind}@${Math.round(s.x)},${Math.round(s.z)}`, s.x, s.z);
  for (const s of B.world.roads.busStops) add('busStop', `${s.c},${s.r},${s.d}`, s.x, s.z);
  for (const r of B.metro?.rides || []) for (const s of r.stations) add('mrt', s.id, s.x, s.z);
  for (const r of B.railway?.rides || []) for (const s of r.stations) add('rail', s.id, s.x, s.z);
  for (const g of B.ferry?.ghats || []) add('ghat', g.id, g.feet[0].x, g.feet[0].z);
  for (const t of B.helicopters?.towers || []) add('heliTower', t.id, t.liftStreet.x, t.liftStreet.z);
  for (const f of B.airport?.fields || []) { const w = f.frame.toWorld(0, 0); add('airport', f.id, w.x, w.z); }
  if (B.army?.toWorld) { const w = B.army.toWorld(0, 0); add('army', 'base', w.x, w.z); }
  for (const c of B.travel?.counters || []) if (c.pose) add('counter', c.def.id, c.pose.x, c.pose.z);
  const F = B.world.terrain?.field;
  if (F) {
    add('sea', 'shore', F.sea.x, 0);
    for (const p of F.pads || []) add('pad', p.id, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2);
  }
  // Fingerprint of the buildings of the first city's blocks (same seed → same buildings).
  const A = { cols: 14, rows: 16 };
  let n = 0, sum = 0;
  for (const p of L.pieces) {
    const c = p.i >> 1, r = p.j >> 1;
    if (!p.content || c < 0 || r < 0 || c >= A.cols || r >= A.rows) continue;
    for (const b of p.content.buildings) { n++; sum += b.x0 * 1.3 + b.z0 * 0.7 + b.floors; }
  }
  out.buildings = { count: n, sum: Math.round(sum) };
  return out;
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 915, height: 412 } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  let ok = true;
  const check = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) ok = false; };
  const base = `http://localhost:${server.address().port}${SUB}/`;
  const shot = async (name) => { if (outDir) { fs.mkdirSync(outDir, { recursive: true }); await page.screenshot({ path: path.join(outDir, `${name}.png`) }); } };
  try {
    await page.goto(`${base}?debug=1&autostart=1&quality=medium`);
    await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
    // The airport is built when near: build it now so its frame and counter exist.
    await page.evaluate(() => window.BC.airport?.build?.('airport'));
    await page.waitForTimeout(2500);
    const snap = await page.evaluate(snapshot);
    console.log(`grid ${snap.grid.cols} x ${snap.grid.rows}, ${snap.items.length} things, ${snap.buildings.count} first-city buildings`);
    if (writeFile) { fs.writeFileSync(writeFile, JSON.stringify(snap, null, 1)); console.log(`snapshot written: ${writeFile}`); }

    if (baselineFile) {
      const old = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
      check(old.buildings.count === snap.buildings.count && old.buildings.sum === snap.buildings.sum,
        `first-city buildings unchanged (${old.buildings.count} → ${snap.buildings.count}, fingerprint ${old.buildings.sum} → ${snap.buildings.sum})`);
      const now = new Map(snap.items.map((i) => [`${i.group}|${i.id}`, i]));
      const grew = !old.grid || old.grid.cols !== snap.grid.cols || old.grid.rows !== snap.grid.rows;
      console.log(`baseline grid ${old.grid ? `${old.grid.cols} x ${old.grid.rows}` : 'unknown'} → ${grew ? 'expects the grow shift' : 'same grid: nothing may move'}`);
      const byGroup = {};
      for (const o of old.items) {
        const g = (byGroup[o.group] ||= { same: 0, moved: 0, bad: [] });
        const want = expectedMove(o, grew);
        // Poster ids contain the position: look them up by the expected position instead.
        let n = now.get(`${o.group}|${o.id}`);
        if (o.group.startsWith('poster:')) n = snap.items.find((i) => i.group === o.group && Math.abs(i.x - want.x) < 0.05 && Math.abs(i.z - want.z) < 0.05);
        if (!n) { g.bad.push(`${o.id} missing`); continue; }
        const d = Math.hypot(n.x - want.x, n.z - want.z);
        if (d > 0.05) g.bad.push(`${o.id} at ${n.x},${n.z} (expected ${want.x.toFixed(1)},${want.z.toFixed(1)})`);
        else if (want.x !== o.x || want.z !== o.z) g.moved++; else g.same++;
      }
      for (const [grp, g] of Object.entries(byGroup)) {
        check(!g.bad.length, `${grp}: ${g.same} in place, ${g.moved} moved with the land${g.bad.length ? ` — ${g.bad.length} wrong: ${g.bad.slice(0, 4).join('; ')}` : ''}`);
      }
    }

    // ---- the grown city (skipped on the old version)
    const info = await page.evaluate(() => {
      const B = window.BC, L = B.world.layout;
      if (!L.inAnchor) return null;
      const d = {};
      for (const p of L.pieces) {
        const dist = L.districts[p.district];
        const k = (d[dist.id] ||= { blocks: 0, buildings: 0, reserved: 0, places: 0, water: 0, park: 0 });
        const block = (p.i & 1) && (p.j & 1);
        if (p.kind === 3 && !p.reserved) { k.blocks++; k.buildings += p.content?.buildings.length || 0; }
        if (p.reserved && block) k.reserved += p.content.buildings.length === 0 ? 1 : 100;
        else if (p.landmark && block) k.places++; // Roadmap 3 C4: the plots got their places
        if (p.kind === 4 && block) k.water++;
        if (p.kind === 5 && block) k.park++;
      }
      const blockOf = (x, z) => [Math.floor((x - L.ox) / L.P), Math.floor((z - L.oz) / L.P)];
      const kinds = {};
      for (const s of B.posters?.slots || []) {
        const [c, r] = blockOf(s.x, s.z);
        if (!L.inAnchor(c, r)) kinds[s.kind] = (kinds[s.kind] || 0) + 1;
      }
      const mrt = B.metro?.rides?.[0]?.stations.map((s) => s.id) || [];
      return { districts: d, size: { w: L.maxX - L.minX, d: L.maxZ - L.minZ }, slots: kinds, mrt };
    });
    if (info) {
      for (const id of ['mirpur', 'uttara', 'baridhara-badda', 'rampura-banasree', 'jatrabari']) {
        const k = info.districts[id];
        check(k && k.blocks > 10 && k.buildings > k.blocks * 4, `${id}: ${k?.blocks} blocks, ${k?.buildings} buildings, ${k?.water} lake, ${k?.park} park blocks`);
        // C3 kept two empty plots per new district; C4 built places on them (landmark blocks).
        check(k && k.reserved + k.places >= 2 && k.reserved < 100, `${id}: ${k?.places} landmark places + ${k?.reserved} empty plots`);
      }
      const across = Math.hypot(info.size.w, info.size.d);
      check(info.size.w > 1900 && info.size.d > 2100, `city ${info.size.w.toFixed(0)} x ${info.size.d.toFixed(0)} m (corner to corner ${across.toFixed(0)} m ≈ ${(across / 14 / 60).toFixed(1)} min at 50 km/h, more along the streets)`);
      check((info.slots.billboard || 0) >= 20 && (info.slots.led || 0) >= 8 && (info.slots.wall || 0) >= 20 && (info.slots.busStop || 0) > 50,
        `poster slots in the new land: ${JSON.stringify(info.slots)}`);
      check(info.mrt[0] === 'mrt-uttara-north' && info.mrt.includes('mrt-mirpur-10'), `MRT Line 6 stations: ${info.mrt.join(', ')}`);

      // Stand in each new district for a while: traffic, people, a photo.
      const visit = async (name, col, row, heading, wait = 9000) => {
        await page.evaluate(([c, r, h]) => {
          const j = window.BC.world.layout.crossingCentre(c, r);
          window.BC.events.emit('player:teleport', { x: j.x + 9, z: j.z + 9, heading: h });
        }, [col, row, heading]);
        await page.waitForTimeout(wait);
        const st = await page.evaluate(() => {
          const B = window.BC, p = B.player.position;
          const panel = document.getElementById('debug-panel')?.textContent || '';
          return { district: B.world.layout.districtAt(p.x, p.z)?.id, panel };
        });
        await shot(name);
        await aerial(`${name}-air`, col, row);
        return st;
      };
      // A paused photo from above (like tools/landmark-shots.js), UI hidden.
      const aerial = async (name, col, row, dist = 190, lift = 120) => {
        if (!outDir) return;
        await page.evaluate(async ([c, r, dist, lift]) => {
          const BC = window.BC;
          const j = BC.world.layout.crossingCentre(c, r);
          document.getElementById('ui').style.visibility = 'hidden';
          const d = document.getElementById('debug-panel'); if (d) d.style.visibility = 'hidden';
          BC.setPaused('shots', true);
          await BC.world.buildAround(j.x, j.z);
          BC.world.update(0, { x: j.x, z: j.z });
          BC.camera.position.set(j.x + dist * 0.6, lift, j.z + dist * 0.8);
          BC.camera.lookAt(j.x, 0, j.z);
          BC.world.sky.update(BC.camera);
          BC.graphics.update(0, { x: j.x, z: j.z });
          BC.graphics.render(0);
        }, [col, row, dist, lift]);
        await page.waitForTimeout(150);
        await shot(name);
        await page.evaluate(() => {
          const BC = window.BC;
          document.getElementById('ui').style.visibility = '';
          const d = document.getElementById('debug-panel'); if (d) d.style.visibility = '';
          BC.setPaused('shots', false);
        });
      };
      const spots = [
        ['district-mirpur', 4, -3, Math.PI * 0.75], ['district-uttara', 10, -2, Math.PI],
        ['district-baridhara', 16, -1, -Math.PI / 2], ['district-rampura', 17, 4, Math.PI],
        ['district-jatrabari', 17, 12, Math.PI], ['mrt-north-end', 9, -5, Math.PI],
      ];
      for (const [name, c, r, h] of spots) {
        const st = await visit(name, c, r, h);
        const people = +(/people (\d+)\//.exec(st.panel)?.[1] || 0);
        const traffic = +(/traffic (\d+)/.exec(st.panel)?.[1] || 0);
        const fps = /FPS (\d+)/.exec(st.panel)?.[1];
        const tris = /tris ([\d.]+k)/.exec(st.panel)?.[1];
        console.log(`  ${name}: ${st.district}, FPS ${fps}, ${tris} triangles, ${people} people, ${traffic} AI cars`);
        if (name.startsWith('district-')) check(people > 0 && traffic > 0, `${name}: street life (${people} people, ${traffic} AI cars)`);
      }
      // The moved airport, seen from its road.
      await page.evaluate(() => {
        const hw = window.BC.world.terrain.field.highways.find((h) => h.id === 'airport-road');
        window.BC.events.emit('player:teleport', { x: hw.pts[0][0] + 20, z: hw.pts[0][1] + 6, heading: Math.PI / 2 });
      });
      await page.waitForTimeout(6000);
      await shot('airport-moved');
      await aerial('airport-air', 11.45, -8.8, 260, 110);
      await aerial('north-edge-air', 7, -6, 260, 110);
      // The big map.
      await page.evaluate(() => { window.BC.events.emit('map:open'); const d = document.getElementById('debug-panel'); if (d) d.style.visibility = 'hidden'; });
      await page.waitForTimeout(1200);
      for (let k = 0; k < 6; k++) { await page.click('[data-zoom="-1"]').catch(() => {}); await page.waitForTimeout(150); }
      await page.waitForTimeout(800);
      await shot('big-map');
      await page.evaluate(() => { const d = document.getElementById('debug-panel'); if (d) d.style.visibility = ''; });
      await page.keyboard.press('Escape');
      // The current version (src/core/save.js → SAVE_VERSION), so this check does not go stale.
      const { ver, want } = await page.evaluate(async () => { const m = await import('./src/core/save.js'); return { ver: m.save.data.version, want: m.SAVE_VERSION }; });
      check(ver === want, `save version ${ver}`);

      // Old saves (v6): a spot in the old countryside (north of the first city, now Uttara) is
      // dropped → he starts at the spawn corner; a spot inside the first city is kept to the cm.
      for (const [label, spot, keep] of [['old airport area', { x: 500, z: -1200 }, false], ['Shahbag', { x: -374.2, z: 199.4 }, true]]) {
        await page.goto(`${base}?debug=1`); // not started: nothing flushes over the test save
        await page.evaluate(([key, p]) => {
          localStorage.clear();
          localStorage.setItem(key, JSON.stringify({ version: 6, createdAt: 1, updatedAt: 1, cash: 777, player: { ...p, heading: 0 }, home: null, garage: null,
            settings: {}, owned: { vehicles: [], homes: [], weapons: [], outfits: [] }, flags: { ageOk: true }, city: 'breaking', unlockedCities: ['breaking'], cities: {}, travel: null }));
        }, [SAVE_KEY, spot]);
        await page.goto(`${base}?debug=1&autostart=1&quality=low`);
        await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
        const st = await page.evaluate(async () => {
          const { save } = await import('./src/core/save.js');
          const p = window.BC.player.position;
          return { v: save.data.version, x: p.x, z: p.z, cash: save.data.cash, free: !window.BC.world.collision.isBlocked(p.x, p.z, 0.3), inCity: !!window.BC.world.layout.pieceAt(p.x, p.z) };
        });
        const at = Math.hypot(st.x - spot.x, st.z - spot.z) < 0.1;
        check(st.v === want && st.cash === 777 && st.free && st.inCity && at === keep,
          `v6 save in ${label}: v${st.v}, cash ${st.cash}, starts at ${st.x.toFixed(1)}, ${st.z.toFixed(1)} (${keep ? 'kept' : 'moved to a safe spot'}, free ${st.free})`);
      }
    }
  } catch (err) {
    ok = false;
    console.log('FAIL:', err.message);
  }
  if (problems.length) { ok = false; console.log('FAIL: console errors:\n' + problems.slice(0, 10).join('\n')); }
  await browser.close();
  server.close();
  console.log(ok ? 'GROW CHECK PASSED' : 'GROW CHECK FAILED');
  process.exit(ok ? 0 : 1);
})();
