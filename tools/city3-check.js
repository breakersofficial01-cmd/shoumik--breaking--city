// Roadmap 3 C6 check — a tool for Claude sessions, not part of the game.
// "White Mountain City (City 3, London look)": boots ?city=city3 headless and checks
//   data      City 3 uses its own files (seed, 14 x 16 grid, districts, places, terrain) and
//             Breaking City never downloads them (the files only load on a trip to City 3)
//   river     the Silverbourne runs across the middle: water on both banks, four road bridges
//             over it (land under the road), and its channels carry on into the hills and the sea
//   places    every place with a landmark has it built; the observation wheel turns; mission
//             spots are tagged (data only) and none is a religious place
//   streets   red double-deckers (decks 2, code-built) and black cabs are the hired rides; no
//             rickshaws or CNGs; red phone boxes; UNDERGROUND entrances; drizzle on the first
//             visit; posters: only posters for this city (data/posters.json → cities)
//   travel    all five travel counters are placed and data/cities.json → arrival names them
//   class     Breaking School and Breaking Biology: door → classroom → desk → Class Mode in Bangla
//   photos    skyline, river and bridges, clock tower, wheel, bus and cab, phone box,
//             underground entrance, drizzle, classrooms
// Fails on any console error.
//
//   node tools/city3-check.js --three <dir of three@0.170.0> --out <folder> [--quality medium]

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
const CITY_DIR = path.join(ROOT, 'data/cities/city3');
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
  const calls = () => page.evaluate(async () => { await new Promise((r) => setTimeout(r, 4000)); const B = window.BC; let n = 0; for (let i = 0; i < 5; i++) { await new Promise((r) => requestAnimationFrame(r)); n = Math.max(n, B.renderer.info.render.calls); } return n; });
  const resume = () => page.evaluate(() => window.BC.setPaused('shots', false));

  try {
    // ------------------------------------------------------------ Breaking City first
    console.log('--- Breaking City');
    await page.goto(base);
    await running();
    const bc = await page.evaluate(() => ({ city: window.BC.cityId, phones: window.BC.features.get('streetExtras')?.phones.length ?? -1, spinners: window.BC.world.landmarks.spinners.length }));
    check(bc.city === 'breaking', `a new game starts in Breaking City (${bc.city})`);
    check(bc.phones === 0 && bc.spinners === 0, `no phone boxes or turning wheel in Breaking City (${bc.phones}, ${bc.spinners})`);
    const bcCalls = await calls();
    const early = requested.filter((p) => p.startsWith('/data/cities/city3/'));
    check(early.length === 0, `Breaking City downloads none of City 3's files (${early.length})`);
    const kb = fs.readdirSync(CITY_DIR).reduce((s, f) => s + fs.statSync(path.join(CITY_DIR, f)).size, 0) / 1024;
    check(kb < 400, `City 3's data files: ${kb.toFixed(0)} KB (downloaded on the first trip there)`);

    // ------------------------------------------------------------ City 3: data
    console.log('--- City 3: data');
    await page.goto(`${base}&city=city3&hour=12`);
    await running();
    await ui(false);
    const d = await page.evaluate(() => {
      const B = window.BC, w = B.config.get('world'), c = B.config.get('cities').cities.find((x) => x.id === 'city3');
      return { city: B.cityId, seed: w.seed, grid: w.grid, districts: (B.config.get('districts').districts || []).map((x) => x.id), name: c.name, ready: c.ready };
    });
    const c3Calls = await calls();
    check(c3Calls < bcCalls, `fewer draw calls at the start than Breaking City (${c3Calls} vs ${bcCalls})`);
    const own = JSON.parse(fs.readFileSync(path.join(CITY_DIR, 'world.json'), 'utf8'));
    check(d.city === 'city3' && d.ready, `?city=city3 plays White Mountain City (${d.city}, "${d.name.en}" / "${d.name.bn}", ready ${d.ready})`);
    check(d.seed === own.seed, `its own world seed (${d.seed})`);
    check(d.grid.cols === 14 && d.grid.rows === 16, `14 x 16 blocks (${d.grid.cols} x ${d.grid.rows})`);
    check(d.districts.includes('ledger-hill') && !d.districts.includes('midtown') && !d.districts.includes('shahbag-campus'), `its own districts (${d.districts.join(', ')})`);
    const loaded = requested.filter((p) => p.startsWith('/data/cities/city3/')).length;
    check(loaded >= 20, `City 3's own files loaded (${loaded} requests)`);
    const leak = requested.filter((p) => p.startsWith('/data/cities/city2/')).length;
    check(leak === 0, `City 3 loads none of City 2's files (${leak})`);

    // ------------------------------------------------------------ river
    console.log('--- river');
    const rv = await page.evaluate(() => {
      const B = window.BC, L = B.world.layout, W = (x, z) => B.world.waterAt(x, z), z = L.jz(8);
      const bridges = [3, 5, 8, 11].map((c) => ({ c, road: W(L.jx(c), z), east: W(L.jx(c) + 30, z), free: !B.world.collision.isBlocked(L.jx(c), z, 1) }));
      const ch = B.world.terrain?.field?.channels || [];
      return { mid: W(L.jx(1) + 30, z), bridges, west: W(L.minX - 150, z), east: W(L.maxX + 150, z), channels: ch.length };
    });
    check(rv.mid === 'lake', `the Silverbourne flows across the middle of the city (${rv.mid})`);
    for (const b of rv.bridges) check(b.road === null && b.east === 'lake' && b.free, `bridge at column ${b.c}: road over the river (${b.road} / ${b.east}, free ${b.free})`);
    check(rv.channels >= 2 && rv.west === 'river' && rv.east === 'river', `the river carries on west into the hills and east to the sea (${rv.channels} channels: ${rv.west} / ${rv.east})`);

    // ------------------------------------------------------------ places
    console.log('--- places');
    const pl = await page.evaluate(() => {
      const B = window.BC, sites = B.world.landmarks.sites;
      return B.content.get('places').map((p) => ({ id: p.id, name: p.name, type: p.landmark?.type, site: !!sites.find((s) => s.id === p.id), spot: !!p.missionSpot, kinds: p.missionKinds || [] }));
    });
    for (const p of pl.filter((x) => x.type)) check(p.site, `${p.id}: landmark "${p.type}" built`);
    for (const t of ['clockTower', 'observationWheel', 'marketStalls', 'breakingSchool', 'breakingBiology']) check(pl.some((p) => p.type === t && p.site), `a ${t} stands in the city`);
    const spots = pl.filter((p) => p.spot);
    check(spots.length >= 4, `mission spots tagged: ${spots.map((p) => `${p.id} (${p.kinds.join('/')})`).join(', ')}`);
    for (const k of ['race', 'boatChase', 'footChase', 'heliPickup']) check(spots.some((p) => p.kinds.includes(k)), `a mission spot for ${k}`);
    check(!spots.some((p) => RELIGIOUS.test(`${p.id} ${p.type} ${p.name?.en}`)), 'no religious place is a mission spot');
    check(!pl.some((p) => RELIGIOUS.test(`${p.id} ${p.type} ${p.name?.en}`)), 'no religious building is a place');
    check(pl.every((p) => p.name?.en && p.name?.bn), 'every place has an English and a Bangla name');
    // The wheel turns slowly (src/world/landmarks/index.js → spinners): two readings 2 s apart.
    const wl = await page.evaluate(async () => {
      const B = window.BC, s = B.world.landmarks.sites.find((x) => x.id === 'silverbourne-wheel');
      B.setPaused('shots', false);
      B.events.emit('player:teleport', { x: s.cx + 40, z: s.cz - 60 });
      await new Promise((r) => setTimeout(r, 1500));
      const sp = B.world.landmarks.spinners[0], a = sp?.wheel.rotation.z;
      await new Promise((r) => setTimeout(r, 2000));
      return { n: B.world.landmarks.spinners.length, a, b: sp?.wheel.rotation.z, seconds: sp?.seconds };
    });
    check(wl.n === 1 && wl.a !== wl.b, `the observation wheel turns (one turn in ${wl.seconds} s: ${wl.a?.toFixed(4)} → ${wl.b?.toFixed(4)})`);

    // ------------------------------------------------------------ streets
    console.log('--- streets');
    const st = await page.evaluate(() => {
      const B = window.BC, se = B.features.get('streetExtras'), V = B.config.get('vehicles');
      return {
        subways: se.entrances.length, phones: se.phones.length, vents: se.vents.length,
        sign: B.config.get('streetExtras').subways.text,
        bus: { decks: V.types.bus.decks, model: V.types.bus.model, colors: V.types.bus.colors }, taxi: { colors: V.types.taxi.colors, ride: !!V.types.taxi.ride },
        rain: B.weather?.rain ?? -1,
        live: B.posters.live.map((p) => p.id), all: B.content.get('posters').map((p) => ({ id: p.id, cities: p.cities })),
        ...((mix, ids) => {
          const own = ['default', ...ids].map((id) => mix[id]).filter((m) => m?.types);
          return { cabs: own.filter((m) => (m.types.taxi || 0) > 0).length, buses: own.filter((m) => (m.types.bus || 0) > 0).length, rickshaws: own.filter((m) => m.types.rickshaw || m.types.cng).length };
        })(B.config.get('traffic').mix, B.config.get('districts').districts.map((x) => x.id)),
      };
    });
    check(st.subways >= 12, `"${st.sign}" entrances on the sidewalks (${st.subways})`);
    check(st.phones >= 20, `red phone boxes on the sidewalks (${st.phones})`);
    check(st.vents === 0, `no steam vents (${st.vents})`);
    check(st.bus.decks === 2 && st.bus.model == null, `buses are code-built double-deckers (decks ${st.bus.decks}, ${st.bus.colors.join('/')})`);
    check(st.taxi.ride && st.taxi.colors.every((c) => parseInt(c.slice(1), 16) < 0x333333), `taxis are black cabs and the hired ride (${st.taxi.colors.join('/')})`);
    check(st.cabs >= 5 && st.buses >= 5 && st.rickshaws === 0, `cabs in ${st.cabs} and buses in ${st.buses} traffic mixes; no rickshaws or CNGs (${st.rickshaws})`);
    check(st.rain > 0, `a first visit starts in the drizzle (rain ${st.rain.toFixed(2)})`);
    const wrong = st.all.filter((p) => p.cities !== 'all' && !p.cities.includes('city3')).map((p) => p.id);
    check(st.live.length > 0 && !st.live.some((id) => wrong.includes(id)), `posters: ${st.live.length} for this city (${st.live.join(', ')}), none of another city's`);

    // ------------------------------------------------------------ travel
    console.log('--- travel');
    await page.evaluate(async () => { await window.BC.airport.build('airport'); await window.BC.travel.place(); });
    const counters = await page.evaluate(() => window.BC.travel.counters.map((c) => ({ id: c.def.id, mode: c.def.mode, ok: !!c.pose })));
    const arrival = await page.evaluate(() => window.BC.config.get('cities').cities.find((c) => c.id === 'city3').arrival);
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
    const L = await page.evaluate(() => { const L = window.BC.world.layout; return { jx: [...Array(15).keys()].map((c) => L.jx(c)), jz: [...Array(17).keys()].map((r) => L.jz(r)) }; });
    const jx = (c) => L.jx[Math.floor(c)] + (c % 1) * (L.jx[1] - L.jx[0]), jz = (r) => L.jz[Math.floor(r)] + (r % 1) * (L.jz[1] - L.jz[0]);
    const ck = s['clock-tower'], wh = s['silverbourne-wheel'], bs = s['breaking-school'];
    await hour(13);
    await still([jx(9), 60, jz(7)], [jx(11.5), 50, jz(3)]); await shot('skyline'); // Ledger Hill's glass towers from the river
    await still([jx(4.3), 30, jz(8.7)], [jx(7), 0, jz(7.7)]); await shot('river-bridges');
    await still([ck[0] + 70, 30, ck[2] + 130], [ck[0] + 30, 40, ck[2]]); await shot('clock-tower');
    await still([wh[0] - 40, 14, wh[2] - 150], [wh[0], 40, wh[2]]); await shot('wheel');
    await still([bs[0] + 60, 75, bs[2] + 60], [bs[0], 10, bs[2]]); await shot('breaking-school');
    // A double-decker and a black cab parked side by side on a street.
    const bz = jz(5) + 40, bx = jx(5);
    await page.evaluate(({ x, z }) => { const F = window.BC.fleet; F.create('bus', { x: x - 2.6, z, heading: 0 }); F.create('taxi', { x: x + 2.6, z: z + 4, heading: Math.PI }); }, { x: bx, z: bz });
    await still([bx + 11, 5, bz + 14], [bx, 2, bz]); await shot('bus-and-cab');
    const e = await page.evaluate(() => { const f = window.BC.features.get('streetExtras'); const a = f.entrances[0], p = f.phones[0]; return { a: [a.x, a.y, a.z], p: [p.x, p.y, p.z] }; });
    await still([e.p[0] + 6, e.p[1] + 3, e.p[2] + 5], [e.p[0], e.p[1] + 1.5, e.p[2]]); await shot('phone-box');
    await still([e.a[0] + 7, e.a[1] + 4, e.a[2] + 6], [e.a[0], e.a[1] + 1, e.a[2]]); await shot('underground');
    await hour(20);
    await still([ck[0] + 70, 30, ck[2] + 130], [ck[0] + 30, 40, ck[2]]); await shot('clock-tower-night');
    await resume();
    // Drizzle needs the game running (drops fall round the camera): the camera follows a fixed point.
    await hour(13);
    await page.evaluate(({ ck }) => {
      const B = window.BC, rig = B.cameraRig, cam = B.camera, orig = rig.update.bind(rig);
      B.events.emit('weather:set', { rain: 1 });
      B.events.emit('player:teleport', { x: ck[0] + 60, z: ck[2] + 90 });
      rig.update = (...a) => { orig(...a); cam.position.set(ck[0] + 60, 6, ck[2] + 110); cam.lookAt(ck[0] + 20, 20, ck[2]); };
    }, { ck });
    await page.waitForTimeout(5000);
    await shot('drizzle');
    console.log(await page.evaluate(() => { const r = window.BC.renderer.info; return `last frame: ${r.render.calls} draw calls, ${Math.round(r.render.triangles / 1000)}k triangles, ${r.memory.textures} textures`; }));
    await page.evaluate(() => localStorage.clear());
  } catch (err) {
    fails.push(err.message);
    console.log('FAIL:', err.message);
  }
  if (problems.length) { fails.push('console errors'); console.log('FAIL: console errors:\n' + problems.join('\n')); }
  await browser.close();
  server.close();
  console.log(fails.length ? `CITY 3 CHECK FAILED (${fails.length})` : 'CITY 3 CHECK PASSED');
  process.exit(fails.length ? 1 : 0);
})();
