// Roadmap 3 C4 check — a tool for Claude sessions, not part of the game.
// "Breaking City grows (things to do)": the ten new places of the grown districts.
// Boots the game headless and checks, for the places listed in C4 below:
//   places   each one is in data/places.json with a landmark that was built, a ride stand
//            (hired rickshaw / CNG goes there), a GPS route along the roads from the city centre,
//            poster slots near it; no empty plot is left in data/districts.json → reservedPlots
//   mosque   scenery only: solid, no door, no entrance ring, no hotel, nothing to press; photos
//   hangout  the dancers of data/hotspots.json come alive in the middle of the plaza; photos
//   class    the second campuses and the coaching centre: door → classroom → desk → Class Mode
//            opens with the place's institute (its lessons); photos
//   live     the live-music restaurants: band of four on the stage, the band music is heard
//            inside, the dance floor works (ঢোকো / E = dance); the night lounge has its bar
//            (ordering food in all three is tools/hotel-check.js); photos
// Fails on any console error.
//
//   node tools/c4-check.js --three <dir of three@0.170.0> --out <folder> [--quality medium] [--only places,mosque,hangout,class,live]

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = path.resolve(arg('out', path.join(ROOT, 'shots')));
const quality = arg('quality', 'medium');
const only = arg('only', 'places,mosque,hangout,class,live').split(',');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json', '.svg': 'image/svg+xml' };
const SUB = '/shoumik--breaking--city';

// The C4 places by kind (ids from data/places.json).
const C4 = {
  mosque: ['mirpur-mosque', 'jatrabari-mosque'],
  hangout: ['mirpur-hangout', 'baridhara-hangout'],
  class: ['uttara-campus', 'banasree-campus', 'jatrabari-coaching'],
  live: ['uttara-live-kitchen', 'banasree-music-cafe'],
  lounge: ['baridhara-lounge'],
};
const ALL = Object.values(C4).flat();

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
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=12`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  const ui = (on) => page.evaluate((on) => { document.getElementById('ui').style.display = on ? '' : 'none'; const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; }, on);
  const wait = (fn, a, timeout = 90000) => page.waitForFunction(fn, a, { timeout, polling: 250 }).then(() => true, () => false);
  const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
  const hour = (h) => page.evaluate((h) => window.BC.events.emit('time:set', { hour: h }), h);
  const site = (id) => page.evaluate((id) => { const s = window.BC.world.landmarks.sites.find((x) => x.id === id); return s && { cx: s.cx, cz: s.cz, y: s.y, angle: s.angle }; }, id);
  /** Shoumik to a local point of a landmark plot (+z = its front). */
  const putLocal = (id, lx, lz, lh = Math.PI) => page.evaluate(({ id, lx, lz, lh }) => {
    const B = window.BC, s = B.world.landmarks.sites.find((x) => x.id === id);
    const c = Math.cos(s.angle), n = Math.sin(s.angle);
    B.events.emit('player:teleport', { x: s.cx + lx * c + lz * n, z: s.cz - lx * n + lz * c, heading: lh + s.angle });
  }, { id, lx, lz, lh });
  /** A still photo from a local camera point of a landmark plot (the game pauses meanwhile). */
  const camLocal = (id, cam, look) => page.evaluate(async ({ id, cam, look }) => {
    const B = window.BC, s = B.world.landmarks.sites.find((x) => x.id === id);
    const c = Math.cos(s.angle), n = Math.sin(s.angle);
    const W = (p) => [s.cx + p[0] * c + p[2] * n, s.y + p[1], s.cz - p[0] * n + p[2] * c];
    B.setPaused('shots', true);
    const at = W(cam);
    await B.world.buildAround(at[0], at[2]);
    B.world.update(0, { x: at[0], z: at[2] });
    B.camera.position.set(...at);
    B.camera.lookAt(...W(look));
    B.world.sky.update(B.camera);
    B.graphics.update(0, { x: at[0], z: at[2] });
    B.graphics.render(0);
  }, { id, cam, look });
  const resume = () => page.evaluate(() => window.BC.setPaused('shots', false));
  await ui(false);

  try {
    // ------------------------------------------------------------ places
    if (only.includes('places')) {
      console.log('--- places');
      const info = await page.evaluate((ids) => {
        const B = window.BC, roads = B.world.roads, L = B.world.layout;
        const places = B.content.get('places');
        const centre = roads.nearestJunction(L.jx(7), L.jz(8));
        const slots = B.posters?.slots || [];
        return {
          plots: (B.config.get('districts').reservedPlots?.list || []).length,
          rows: ids.map((id) => {
            const p = places.find((x) => x.id === id);
            if (!p) return { id, missing: true };
            const s = B.world.landmarks.sites.find((x) => x.id === id);
            const c = L.crossingCentre(p.col, p.row);
            const route = centre ? roads.route(centre.c, centre.r, p.col, p.row) : null;
            const near = s ? slots.filter((q) => Number.isFinite(q.x) && Math.hypot(q.x - s.cx, q.z - s.cz) < 220).length : 0;
            return { id, name: p.name, type: p.landmark?.type, site: !!s, ride: p.ride && roads.isJunction(p.col, p.row), route: !!route, steps: route?.length || 0, near, standDist: s ? Math.hypot(c.x - s.cx, c.z - s.cz) : -1 };
          }),
        };
      }, ALL);
      check(info.plots === 0, `no empty plot is left (reservedPlots: ${info.plots})`);
      for (const r of info.rows) {
        if (r.missing) { check(false, `${r.id}: in data/places.json`); continue; }
        check(r.name?.en && r.name?.bn, `${r.id}: name "${r.name.en}" / "${r.name.bn}"`);
        check(r.site, `${r.id}: landmark "${r.type}" built`);
        check(r.ride, `${r.id}: hired rickshaw / CNG goes there (ride stand at its junction, ${r.standDist.toFixed(0)} m from it)`);
        check(r.route, `${r.id}: GPS route from the city centre (${r.steps} road steps)`);
        check(r.near >= 2, `${r.id}: poster slots nearby (${r.near} within 220 m)`);
      }
      // The full map with the new names on it.
      await ui(true);
      await page.evaluate(() => window.BC.events.emit('map:open'));
      await page.waitForTimeout(1500);
      await page.click('[data-zoom="-1"]').catch(() => {});
      await page.waitForTimeout(800);
      await shot('map-c4');
      // The legend counts every pin group: 5 schools (2 + 2 campuses + coaching), 6 hotels
      // (3 + 3 C4 venues), 2 hangouts, 2 mosques as sights.
      const legend = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-group]')]
        .map((b) => [b.dataset.group, Number((b.querySelector('small')?.textContent || '0').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/\D/g, ''))])));
      for (const [g, n] of [['school', 5], ['hotels', 6], ['hangouts', 2], ['sights', 2]]) check(legend[g] === n, `map legend: ${g} ${legend[g]} (expected ${n})`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      await ui(false);
    }

    // ------------------------------------------------------------ mosques (scenery only)
    if (only.includes('mosque')) {
      console.log('--- mosque');
      for (const id of C4.mosque) {
        const r = await page.evaluate((id) => {
          const B = window.BC, s = B.world.landmarks.sites.find((x) => x.id === id);
          const c = Math.cos(s.angle), n = Math.sin(s.angle), W = (x, z) => ({ x: s.cx + x * c + z * n, z: s.cz - x * n + z * c });
          const hall = W(0, -18), gate = W(0, 30);
          return {
            hallSolid: B.world.collision.isBlocked(hall.x, hall.z, 0.3), gateOpen: !B.world.collision.isBlocked(gate.x, gate.z, 0.3),
            door: !!B.interiors?.doors.find((d) => d.id === id), marker: !!B.world.landmarks.markers.find((m) => m.id === id),
            hotel: !!B.hotels?.list.find((h) => h.hotel.id === id),
          };
        }, id);
        check(r.hallSolid, `${id}: the prayer hall is solid (no inside)`);
        check(r.gateOpen, `${id}: the courtyard gate is open to walk in`);
        check(!r.door && !r.marker && !r.hotel, `${id}: scenery only — no door, no entrance ring, nothing to do inside`);
        await hour(12);
        await putLocal(id, 0, 50);
        await page.waitForTimeout(1500);
        await camLocal(id, [24, 9, 49], [0, 10, -10]); await shot(`${id}-day`);
        await camLocal(id, [0, 80, 90], [0, 0, -5]); await shot(`${id}-air`);
        await hour(21); await page.waitForTimeout(300);
        await camLocal(id, [24, 9, 49], [0, 10, -10]); await shot(`${id}-night`);
        await resume(); await hour(12);
      }
    }

    // ------------------------------------------------------------ hangout plazas
    if (only.includes('hangout')) {
      console.log('--- hangout');
      for (const id of C4.hangout) {
        const spot = await page.evaluate((id) => { const s = window.BC.hotspots?.spots.find((x) => x.id === id); return s && { x: s.x, z: s.z, places: s.places.length }; }, id);
        check(!!spot, `${id}: hangout spot placed (${spot?.places} dancer spots)`);
        if (!spot) continue;
        const st = await site(id);
        check(Math.hypot(spot.x - st.cx, spot.z - st.cz) < 18, `${id}: the dancers are in the middle of the plaza`);
        await page.evaluate((s) => window.BC.events.emit('player:teleport', { x: s.x + 6, z: s.z + 6, heading: 0 }), spot);
        const live = await wait((id) => window.BC.hotspots.spots.find((x) => x.id === id).live, id, 20000);
        const n = await page.evaluate((id) => window.BC.hotspots.spots.find((x) => x.id === id).dancers.length, id);
        check(live && n >= 6, `${id}: dancers come alive when Shoumik is near (${n})`);
        await hour(19); await page.waitForTimeout(1500);
        await camLocal(id, [22, 9, 40], [0, 1, -6]); await shot(`${id}-evening`);
        await camLocal(id, [0, 70, 70], [0, 0, -4]); await shot(`${id}-air`);
        await resume(); await hour(12);
      }
    }

    // ------------------------------------------------------------ class buildings
    if (only.includes('class')) {
      console.log('--- class');
      await page.evaluate(() => { window.__opened = []; window.BC.events.on('class:opened', (e) => window.__opened.push(e.institute)); });
      for (const id of C4.class) {
        const want = await page.evaluate((id) => window.BC.content.get('places').find((p) => p.id === id).institute, id);
        await hour(12);
        await putLocal(id, 0, 50);
        await page.waitForTimeout(1500);
        await camLocal(id, [26, 10, 49], [0, 14, -8]); await shot(`${id}-outside`);
        await resume();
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
        check(opened && got === want, `${id}: sitting at a desk opens Class Mode for ${want} (${got})`);
        const txt = opened ? await page.textContent('#class-mode .panel') : '';
        const bn = await page.evaluate((id) => window.BC.content.get('places').find((p) => p.id === id).name.bn, id);
        check(txt.includes(bn), `${id}: Class Mode shows the place name in Bangla`);
        await shot(`${id}-class-mode`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(600);
        await ui(false);
        await page.evaluate(() => window.BC.interiors.leave());
        await wait(() => !window.BC.interiors.inside && !window.BC.interiors.busy, null, 15000);
      }
    }

    // ------------------------------------------------------------ live-music restaurants + lounge
    if (only.includes('live')) {
      console.log('--- live');
      for (const id of [...C4.live, ...C4.lounge]) {
        await hour(12);
        await putLocal(id, 0, 40);
        const built = await wait((id) => window.BC.hotels.list.find((h) => h.hotel.id === id)?.built, id, 90000);
        check(built, `${id}: inside built after its stream group arrived`);
        if (!built) continue;
        await page.waitForTimeout(800);
        await camLocal(id, [24, 7, 49], [0, 8, 0]); await shot(`${id}-outside-day`);
        await hour(21); await page.waitForTimeout(300);
        await camLocal(id, [24, 7, 49], [0, 8, 0]); await shot(`${id}-outside-night`);
        await resume(); await hour(19);
        for (let z = 19; z >= 8; z -= 1) { await putLocal(id, 0, z); await page.waitForTimeout(120); }
        check(await wait((id) => window.BC.hotels.inside?.hotel.id === id, id, 10000), `${id}: walked in`);
        await page.waitForTimeout(1500);
        const r = await page.evaluate((id) => {
          const B = window.BC, rt = B.hotels.list.find((h) => h.hotel.id === id);
          const roles = (rt.people?.people || []).map((p) => p.action).filter((a) => ['sing', 'guitar', 'keys', 'drums'].includes(a));
          return { stage: !!rt.place.stage, roles, bar: rt.place.stools.length, dance: !!rt.place.dance, dancers: rt.place.danceSpots.length };
        }, id);
        if (C4.live.includes(id)) {
          check(r.stage && r.roles.length === 4, `${id}: band on the stage (${r.roles.join(', ')})`);
          const D = await page.evaluate((id) => { const d = window.BC.hotels.list.find((h) => h.hotel.id === id).place.dance; return { x: (d.x0 + d.x1) / 2, z: (d.z0 + d.z1) / 2 }; }, id);
          await putLocal(id, D.x, D.z, -Math.PI / 2);
          await page.waitForTimeout(1500);
          const band = await page.evaluate((id) => { const B = window.BC, rt = B.hotels.list.find((h) => h.hotel.id === id); return B.hotels.bands.find((b) => b.song === rt.hotel.stage.song); }, id);
          check(band && band.level > 0.05, `${id}: the band is heard on the dance floor (${band?.song} ${band?.level.toFixed(2)}, ${band?.bpm} bpm)`);
          await page.evaluate(() => window.BC.events.emit('input:action'));
          check(await wait(() => window.BC.player.action === 'dance', null, 5000), `${id}: ঢোকো / E dances in front of the band`);
          await page.waitForTimeout(1200);
          await camLocal(id, [2, 3.0, -16], [26, 1.6, -16.5]); await shot(`${id}-stage`);
          await camLocal(id, [-6, 4.5, 2], [20, 0.5, -18]); await shot(`${id}-room`);
          await resume();
          // A teleport does not stop the dance like walking away does: stop it (as tools/hotel-check.js).
          await page.evaluate(() => window.BC.events.emit('player:action', { name: 'dance', on: false }));
        } else {
          check(r.bar > 0 && r.dance, `${id}: bar with ${r.bar} stools and a dance floor (${r.dancers} dancers)`);
          await camLocal(id, [6, 3.2, -4], [24, 1.2, -18]); await shot(`${id}-bar`);
          await resume();
        }
        for (let z = 8; z <= 22; z += 1) { await putLocal(id, 0, z, 0); await page.waitForTimeout(100); }
        await wait(() => !window.BC.hotels.inside, null, 8000);
      }
    }
  } catch (err) {
    check(false, `error: ${err.message}`);
  }
  if (problems.length) check(false, 'console errors:\n' + problems.join('\n'));
  await browser.close();
  server.close();
  console.log(fails.length ? `C4 CHECK FAILED (${fails.length})` : 'C4 CHECK PASSED');
  process.exit(fails.length ? 1 : 0);
})();
