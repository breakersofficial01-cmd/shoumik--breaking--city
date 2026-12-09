// Roadmap 3 C5 check — a tool for Claude sessions, not part of the game.
// "Shoumik City (City 2, New York look)": boots ?city=city2 headless and checks
//   data      City 2 uses its own files (seed, 14 x 16 grid, districts, places, terrain) and
//             Breaking City never downloads them (the files only load on a trip to City 2)
//   places    every place with a landmark has it built; the statue stands on its own island in
//             the harbour; mission spots are tagged (data only) and none is a religious place
//   streets   subway entrances, steam vents, water towers on roofs, yellow cabs in traffic,
//             English shop signs; posters: only posters for this city (data/posters.json → cities)
//   travel    all five travel counters are placed and data/cities.json → arrival names them
//   class     Breaking School and Breaking Biology: door → classroom → desk → Class Mode in Bangla
//   photos    skyline, park, statue, Neon Square at night, a subway entrance, steam, classrooms
// Fails on any console error.
//
//   node tools/city2-check.js --three <dir of three@0.170.0> --out <folder> [--quality medium]

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = path.resolve(arg('out', path.join(ROOT, 'shots')));
const quality = arg('quality', 'medium');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json', '.svg': 'image/svg+xml' };
const SUB = '/shoumik--breaking--city';
const CITY_DIR = path.join(ROOT, 'data/cities/city2');
const RELIGIOUS = /mosque|masjid|church|temple|mandir|pagoda|shrine|cathedral|synagogue/i;

const requested = [];
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (!p.startsWith(SUB)) { res.writeHead(404); res.end(); return; }
  p = p.slice(SUB.length) || '/';
  if (p.endsWith('/')) p += 'index.html';
  requested.push(p);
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
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  await page.addInitScript(() => { if (!sessionStorage.getItem('kept')) { localStorage.clear(); sessionStorage.setItem('kept', '1'); } });
  const base = `http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}`;
  const running = () => page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  const ui = (on) => page.evaluate((on) => { document.getElementById('ui').style.display = on ? '' : 'none'; const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; }, on);
  const wait = (fn, a, timeout = 90000) => page.waitForFunction(fn, a, { timeout, polling: 250 }).then(() => true, () => false);
  const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
  const hour = (h) => page.evaluate((h) => window.BC.events.emit('time:set', { hour: h }), h);
  /** A still photo: Shoumik goes near `look`, then the game pauses and the camera stands at `cam`. */
  const still = (cam, look) => page.evaluate(async ({ cam, look }) => {
    const B = window.BC;
    B.setPaused('shots', false);
    B.events.emit('player:teleport', { x: look[0] + 2, z: look[2] + 2 });
    await new Promise((r) => setTimeout(r, 1500));
    B.setPaused('shots', true);
    await B.world.buildAround(look[0], look[2]);
    B.world.update(0, { x: look[0], z: look[2] });
    B.camera.position.set(...cam);
    B.camera.lookAt(...look);
    B.world.sky.update(B.camera);
    B.graphics.update(0, { x: look[0], z: look[2] });
    B.graphics.render(0);
  }, { cam, look });
  const resume = () => page.evaluate(() => window.BC.setPaused('shots', false));

  try {
    // ------------------------------------------------------------ Breaking City first
    console.log('--- Breaking City');
    await page.goto(base);
    await running();
    const bc = await page.evaluate(() => ({ city: window.BC.cityId, subways: window.BC.features.get('streetExtras')?.entrances.length ?? -1 }));
    check(bc.city === 'breaking', `a new game starts in Breaking City (${bc.city})`);
    check(bc.subways === 0, `no subway entrances in Breaking City (${bc.subways})`);
    const early = requested.filter((p) => p.startsWith('/data/cities/city2/'));
    check(early.length === 0, `Breaking City downloads none of City 2's files (${early.length})`);
    const kb = fs.readdirSync(CITY_DIR).reduce((s, f) => s + fs.statSync(path.join(CITY_DIR, f)).size, 0) / 1024;
    check(kb < 400, `City 2's data files: ${kb.toFixed(0)} KB (downloaded on the first trip there)`);

    // ------------------------------------------------------------ City 2: data
    console.log('--- City 2: data');
    await page.goto(`${base}&city=city2&hour=12`);
    await running();
    await ui(false);
    const d = await page.evaluate(() => {
      const B = window.BC, w = B.config.get('world');
      return { city: B.cityId, seed: w.seed, grid: w.grid, districts: (B.config.get('districts').districts || []).map((x) => x.id), name: B.config.get('cities').cities.find((c) => c.id === 'city2').name };
    });
    const own = JSON.parse(fs.readFileSync(path.join(CITY_DIR, 'world.json'), 'utf8'));
    check(d.city === 'city2', `?city=city2 plays Shoumik City (${d.city}, "${d.name.en}" / "${d.name.bn}")`);
    check(d.seed === own.seed, `its own world seed (${d.seed})`);
    check(d.grid.cols === 14 && d.grid.rows === 16, `14 x 16 blocks (${d.grid.cols} x ${d.grid.rows})`);
    check(d.districts.includes('midtown') && !d.districts.includes('shahbag-campus'), `its own districts (${d.districts.join(', ')})`);
    const loaded = requested.filter((p) => p.startsWith('/data/cities/city2/')).length;
    check(loaded >= 20, `City 2's own files loaded (${loaded} requests)`);

    // ------------------------------------------------------------ places
    console.log('--- places');
    const pl = await page.evaluate(() => {
      const B = window.BC, sites = B.world.landmarks.sites;
      return B.content.get('places').map((p) => ({ id: p.id, name: p.name, type: p.landmark?.type, site: !!sites.find((s) => s.id === p.id), spot: !!p.missionSpot, kinds: p.missionKinds || [] }));
    });
    for (const p of pl.filter((x) => x.type)) check(p.site, `${p.id}: landmark "${p.type}" built`);
    const spots = pl.filter((p) => p.spot);
    check(spots.length >= 4, `mission spots tagged: ${spots.map((p) => `${p.id} (${p.kinds.join('/')})`).join(', ')}`);
    for (const k of ['race', 'boatChase', 'footChase', 'heliPickup']) check(spots.some((p) => p.kinds.includes(k)), `a mission spot for ${k}`);
    check(!spots.some((p) => RELIGIOUS.test(`${p.id} ${p.type} ${p.name?.en}`)), 'no religious place is a mission spot');
    check(pl.every((p) => p.name?.en && p.name?.bn), 'every place has an English and a Bangla name');
    const statue = await page.evaluate(() => {
      const B = window.BC, s = B.world.landmarks.sites.find((x) => x.id === 'statue-of-learning');
      return s && { z: s.cz, edge: B.world.layout.jz(16) };
    });
    check(statue && statue.z > statue.edge + 100, `the statue stands out in the harbour (${statue && Math.round(statue.z - statue.edge)} m off the shore)`);

    // ------------------------------------------------------------ streets
    console.log('--- streets');
    const st = await page.evaluate(() => {
      const B = window.BC, se = B.features.get('streetExtras');
      return {
        subways: se.entrances.length, vents: se.vents.length, stacks: se.vents.filter((v) => v.stack).length, puffs: se.puffs.length,
        tank: B.config.get('world').props.tank.style,
        live: B.posters.live.map((p) => p.id), all: B.content.get('posters').map((p) => ({ id: p.id, cities: p.cities })),
        // Traffic mixes of City 2's districts + the default (roads outside districts).
        ...((mix, ids) => {
          const own = ['default', ...ids].map((id) => mix[id]).filter((m) => m?.types);
          return { cabs: own.filter((m) => (m.types.taxi || 0) >= Math.max(...Object.values(m.types))).length, rickshaws: own.filter((m) => m.types.rickshaw || m.types.cng).length };
        })(B.config.get('traffic').mix, B.config.get('districts').districts.map((x) => x.id)),
      };
    });
    check(st.subways >= 10, `subway entrances on the sidewalks (${st.subways})`);
    check(st.vents >= 20 && st.stacks > 0 && st.puffs > 0, `steam vents (${st.vents}, ${st.stacks} with a striped stack, ${st.puffs} puffs)`);
    check(st.tank === 'tower', `water towers on the roofs (tank style "${st.tank}")`);
    check(st.cabs >= 5 && st.rickshaws === 0, `yellow cabs are the most common car in ${st.cabs} districts; no rickshaws or CNGs`);
    const wrong = st.all.filter((p) => p.cities !== 'all' && !p.cities.includes('city2')).map((p) => p.id);
    check(st.live.length > 0 && !st.live.some((id) => wrong.includes(id)), `posters: ${st.live.length} for this city (${st.live.join(', ')}), none of another city's`);
    const filt = await page.evaluate(async () => {
      const { inCity } = await import('./src/features/posters/schedule.js');
      return [inCity({ cities: 'all' }, 'city2'), inCity({ cities: ['city2'] }, 'city2'), inCity({ cities: ['breaking'] }, 'city2'), inCity({}, 'city2')];
    });
    check(filt.join() === 'true,true,false,true', `poster cities filter (all / city2 / breaking / none → ${filt.join(', ')})`);

    // ------------------------------------------------------------ travel
    console.log('--- travel');
    await page.evaluate(async () => { await window.BC.airport.build('airport'); await window.BC.travel.place(); });
    const counters = await page.evaluate(() => window.BC.travel.counters.map((c) => ({ id: c.def.id, mode: c.def.mode, ok: !!c.pose })));
    const arrival = await page.evaluate(() => window.BC.config.get('cities').cities.find((c) => c.id === 'city2').arrival);
    for (const mode of ['plane', 'train', 'ship', 'heli', 'car']) {
      const c = counters.find((x) => x.mode === mode);
      check(c && c.ok && arrival[mode] === c.id, `${mode}: counter ${c?.id} placed and is the arrival point (${arrival[mode]})`);
    }

    // ------------------------------------------------------------ classrooms
    console.log('--- class');
    await page.evaluate(() => { window.__opened = []; window.BC.events.on('class:opened', (e) => window.__opened.push(e.institute)); });
    for (const id of ['breaking-school', 'breaking-biology']) {
      await hour(12);
      const door = await page.evaluate((id) => !!window.BC.interiors?.doors.find((d) => d.id === id), id);
      check(door, `${id}: a door leads into a classroom`);
      if (!door) continue;
      await page.evaluate((id) => window.BC.interiors.enter(id), id);
      const inside = await wait(() => window.BC.interiors.inside && !window.BC.interiors.busy, null, 20000);
      check(inside, `${id}: inside the classroom`);
      if (!inside) continue;
      await page.evaluate(() => { const B = window.BC, s = B.interiors.spot('desk'); B.events.emit('player:teleport', { x: s.x, z: s.z, heading: s.heading, deck: B.interiors.inside.deck }); });
      await page.waitForTimeout(800);
      await page.evaluate(() => window.BC.events.emit('input:action'));
      await ui(true);
      const opened = await page.waitForSelector('#class-mode:not([hidden])', { timeout: 8000 }).then(() => true, () => false);
      const got = await page.evaluate(() => window.__opened[window.__opened.length - 1]);
      check(opened && got === id, `${id}: sitting at a desk opens Class Mode (${got})`);
      const txt = opened ? await page.textContent('#class-mode .panel') : '';
      check(/[ঀ-৿]/.test(txt), `${id}: Class Mode is in Bangla`);
      await shot(`class-${id}`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(600);
      await ui(false);
      await page.evaluate(() => window.BC.interiors.leave());
      await wait(() => !window.BC.interiors.inside && !window.BC.interiors.busy, null, 15000);
    }

    // ------------------------------------------------------------ photos
    console.log('--- photos');
    const s = await page.evaluate(() => Object.fromEntries(window.BC.world.landmarks.sites.map((x) => [x.id, [x.cx, x.y, x.cz]])));
    const park = await page.evaluate(() => { const L = window.BC.world.layout; return [L.jx(7), 0, L.jz(6)]; });
    const ns = s['neon-square'], bs = s['breaking-school'], sl = s['statue-of-learning'];
    await hour(12);
    await still([0, 95, -40], [0, 55, 320]); await shot('skyline-day'); // from over the park, south to midtown
    await still([park[0] + 100, 70, park[2] - 140], park); await shot('park-day');
    await still([bs[0] + 60, 75, bs[2] + 60], [bs[0], 10, bs[2]]); await shot('breaking-school');
    await hour(19);
    await still([sl[0] + 70, 60, sl[2] + 120], [sl[0], 40, sl[2]]); await shot('statue-dusk');
    await hour(21);
    await still([ns[0] + 12, 48, ns[2] + 22], [ns[0], 2, ns[2]]); await shot('neon-square-night');
    const e = await page.evaluate(() => { const f = window.BC.features.get('streetExtras'); const a = f.entrances[0]; const v = f.vents.find((x) => x.stack) || f.vents[0]; return { a: [a.x, a.y, a.z], v: [v.x, v.y, v.z] }; });
    await still([e.a[0] + 7, e.a[1] + 4, e.a[2] + 6], [e.a[0], e.a[1] + 1, e.a[2]]); await shot('subway-night');
    await resume();
    // Steam needs the game running (puffs rise near Shoumik): the camera follows a fixed point.
    await page.evaluate(({ v }) => {
      const B = window.BC, rig = B.cameraRig, cam = B.camera, orig = rig.update.bind(rig);
      B.events.emit('player:teleport', { x: v[0] + 2, z: v[2] + 2 });
      rig.update = (...a) => { orig(...a); cam.position.set(v[0], v[1] + 3, v[2] + 14); cam.lookAt(v[0], v[1] + 2.5, v[2]); };
    }, e);
    await page.waitForTimeout(5000);
    await shot('steam-night');
    console.log(await page.evaluate(() => { const r = window.BC.renderer.info; return `last frame: ${r.render.calls} draw calls, ${Math.round(r.render.triangles / 1000)}k triangles, ${r.memory.textures} textures`; }));
    await page.evaluate(() => localStorage.clear());
  } catch (err) {
    fails.push(err.message);
    console.log('FAIL:', err.message);
  }
  if (problems.length) { fails.push('console errors'); console.log('FAIL: console errors:\n' + problems.join('\n')); }
  await browser.close();
  server.close();
  console.log(fails.length ? `CITY 2 CHECK FAILED (${fails.length})` : 'CITY 2 CHECK PASSED');
  process.exit(fails.length ? 1 : 0);
})();
