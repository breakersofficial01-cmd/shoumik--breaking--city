// Interior check (Roadmap 2, Session 11) — a tool for Claude sessions, not part of the game.
// Boots the game headless and walks into buildings (src/features/interiors/, data/interiors.json):
//   doors   every door is placed, no room is built at the start, the rings it replaced are off
//   home    buys a home → its door; walks IN through the door (W key), wardrobe (outfit changes),
//           bed (sleep = full health + save + spawn point), garage door (out next to the vehicles),
//           walks OUT through the door
//   shop    weapon shop / restaurant / clothes shop: the shop panel opens at the counter inside
//   class   Breaking Biology classroom: sit at a desk → Class Mode → one Lesson Check question in
//           Bangla (Bangla digits, সঠিক!, money only for right answers, YouTube = external link only)
//   police  busted with cash → taken to the Police HQ front desk → bail paid there → free inside →
//           walks out; walking into Police HQ with stars = busted
//   stars   inside a shop with stars: safe (no damage), stars do not fade, police wait at the door
//   apartment  stairwell → stairs → the flat → back down → out
// Also prints FPS inside each room (headless software rendering — compare only) and fails on any
// console error.
//
//   node tools/interior-check.js --three <dir of three@0.170.0> --out <folder> [--quality medium]
//        [--only doors,home,shop,class,police,stars,apartment]

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = arg('out', path.join(ROOT, 'shots'));
const quality = arg('quality', 'medium');
const only = arg('only', 'doors,home,shop,class,police,stars,apartment').split(',');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json' };
const SUB = '/shoumik--breaking--city';
const BN = /[০-৯]/;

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
  const fpsList = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); if (/interiors/.test(m.text())) console.log('  game:', m.text()); });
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
  const wait = (fn, a, timeout = 30000) => page.waitForFunction(fn, a, { timeout, polling: 200 }).then(() => true, () => false);
  const ev = (name, payload = {}) => page.evaluate(({ name, payload }) => window.BC.events.emit(name, payload), { name, payload });
  const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`) });
  const cash = () => page.evaluate(() => window.BC.economy.getCash());
  const insideId = () => page.evaluate(() => window.BC.interiors.inside?.door.id || null);
  const roomIndex = () => page.evaluate(() => window.BC.interiors.inside?.index ?? -1);
  const idle = () => wait(() => !window.BC.interiors.busy, null, 10000);
  const fps = async (label) => {
    const f = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(tick); else res(n / ((performance.now() - t0) / 1000)); }; requestAnimationFrame(tick); }));
    fpsList.push(`${label} ${f.toFixed(1)}`);
    console.log(`  FPS ${label}: ${f.toFixed(1)}`);
  };

  /** Stand in front of a door, facing it, and walk into it with the W key. */
  const walkIn = async (id) => {
    await page.evaluate((id) => {
      const d = window.BC.interiors.doors.find((x) => x.id === id);
      window.BC.events.emit('player:teleport', { x: d.x + d.nx * 3.2, z: d.z + d.nz * 3.2, heading: d.angle + Math.PI });
    }, id);
    await wait((id) => window.BC.interiors.doors.find((x) => x.id === id).built, id, 15000);
    await page.waitForTimeout(400);
    await page.keyboard.down('w');
    const ok = await wait((id) => window.BC.interiors.inside?.door.id === id, id, 12000);
    await page.keyboard.up('w');
    await idle();
    return ok;
  };
  /** Inside: face the door from just in front of it and walk out with the W key. */
  const walkOut = async () => {
    const before = await page.evaluate(() => { const I = window.BC.interiors.inside; return I ? `${I.door.id}/${I.index}` : null; });
    await page.evaluate(() => {
      const I = window.BC.interiors.inside;
      const p = I.room.toWorld(0, -2.2);
      window.BC.events.emit('player:teleport', { x: p.x, z: p.z, heading: I.room.angle, deck: I.deck });
    });
    await page.waitForTimeout(300);
    await page.keyboard.down('w');
    const ok = await wait((b) => { const I = window.BC.interiors.inside; return !I || `${I.door.id}/${I.index}` !== b; }, before, 12000);
    await page.keyboard.up('w');
    await idle();
    return ok;
  };
  /** Stand on a spot of the current room and press ঢোকো / E. */
  const useSpot = async (kind) => {
    await idle();
    const ok = await page.evaluate((kind) => {
      const B = window.BC, s = B.interiors.spot(kind);
      if (!s) return false;
      B.events.emit('player:teleport', { x: s.x, z: s.z, heading: s.heading, deck: B.interiors.inside.deck });
      return true;
    }, kind);
    await page.waitForTimeout(400);
    await ev('input:action');
    return ok;
  };

  // ---- doors
  const info = await page.evaluate(() => ({
    doors: window.BC.interiors.doors.map((d) => ({ id: d.id, kind: d.kind, built: !!d.built })),
    rings: window.BC.features.get('shops').spots.filter((s) => s.indoor).map((s) => s.id),
  }));
  if (only.includes('doors')) {
    console.log('--- doors');
    console.log('  ' + (await page.evaluate(() => window.BC.interiors.report().join('\n  '))));
    check(info.doors.length >= 12, `${info.doors.length} doors placed (6 shops, 2 classrooms, Police HQ, 3 apartments)`);
    check(info.doors.every((d) => !d.built), 'no room is built at the start (built only near a door)');
    check(info.rings.length === 6, `the 6 shop rings that became doors are switched off (${info.rings.join(', ')})`);
  }

  // ---- home
  if (only.includes('home')) {
    console.log('--- home');
    await page.evaluate(() => { const B = window.BC; B.save.data.owned.homes.push('dhanmondi-flat'); B.events.emit('home:owned', { id: 'dhanmondi-flat' }); });
    check(await wait(() => window.BC.interiors.doors.some((d) => d.id === 'home-dhanmondi-flat'), null, 5000), 'the owned home got a door');
    await ev('player:damage', { amount: 40 });
    const hurt = await page.evaluate(() => window.BC.player.health.value);
    await page.evaluate(() => { const d = window.BC.interiors.doors.find((x) => x.id === 'home-dhanmondi-flat'); window.BC.events.emit('player:teleport', { x: d.x + d.nx * 3, z: d.z + d.nz * 3, heading: d.angle + Math.PI }); });
    await wait(() => window.BC.interiors.doors.find((x) => x.id === 'home-dhanmondi-flat').built, null, 15000);
    if (quality !== 'low') check(await wait(() => { const d = window.BC.interiors.doors.find((x) => x.id === 'home-dhanmondi-flat'); return d.built && d.builtWithKit; }, null, 60000), 'furniture models (Kenney Furniture Kit) used on Medium/High');
    await page.waitForTimeout(500);
    await shot('home-door');
    check(await walkIn('home-dhanmondi-flat'), 'walked into the home through the door (W key)');
    const st = await page.evaluate(() => ({ deck: !!window.BC.player.deck, cam: window.BC.cameraRig.mode === window.BC.cameraRig.cfg.interior, light: window.BC.world.sky.indoorLight, indoor: !!window.BC.player.indoor }));
    check(st.deck && st.cam && st.light > 0 && st.indoor, 'inside: room deck, indoor camera, indoor light, safe flag');
    await page.waitForTimeout(1200);
    await shot('home-inside');
    await fps('home');
    // Wardrobe
    const before = await page.evaluate(() => window.BC.player.outfit);
    await useSpot('wardrobe');
    check(await wait(() => !document.getElementById('wardrobe-panel').hidden, null, 4000), 'wardrobe panel opens');
    await shot('home-wardrobe');
    await page.click('#wardrobe-panel [data-outfit]');
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => window.BC.player.outfit);
    check(after && after !== before, `outfit changed (${before} → ${after})`);
    await page.click('#wardrobe-panel .panel-close');
    // Bed
    await useSpot('bed');
    check(await wait(() => !document.getElementById('shop-panel').hidden, null, 8000), 'sleeping: the "good sleep" panel opens');
    const slept = await page.evaluate(() => ({ h: window.BC.player.health.value, max: window.BC.player.health.max, home: window.BC.save.data.home }));
    check(hurt < slept.max && slept.h === slept.max, `sleep = full health (${hurt} → ${slept.h})`);
    check(slept.home?.id === 'dhanmondi-flat' && slept.home.x != null, 'sleep = this home is the spawn point (save.data.home)');
    await shot('home-slept');
    await page.click('#shop-panel .panel-close');
    // Garage (with an owned car parked there)
    await ev('vehicle:grant', { type: 'sedan' });
    await useSpot('garage');
    check(await wait(() => !window.BC.interiors.inside && !window.BC.interiors.busy, null, 8000), 'garage door → out on the street');
    const g = await page.evaluate(() => {
      const B = window.BC, p = B.player.position;
      const owned = B.fleet.vehicles.filter((v) => v.tags.owned);
      return { y: p.y - B.world.heightAt(p.x, p.z), deck: !!B.player.deck, near: owned.length ? Math.min(...owned.map((v) => Math.hypot(v.x - p.x, v.z - p.z))) : -1 };
    });
    check(!g.deck && Math.abs(g.y) < 0.6, 'garage: back on the street level');
    console.log(`  nearest owned vehicle ${g.near.toFixed(1)} m`);
    if (g.near >= 0) check(g.near < 15, 'garage: next to the parked owned vehicles');
    await shot('home-garage-exit');
    // In and out through the door again.
    check(await walkIn('home-dhanmondi-flat'), 'in again');
    check(await walkOut(), 'walked out through the door (W key)');
    const out = await page.evaluate(() => { const B = window.BC, d = B.interiors.doors.find((x) => x.id === 'home-dhanmondi-flat'), p = B.player.position; return { dist: Math.hypot(p.x - d.outside.x, p.z - d.outside.z), deck: !!B.player.deck, light: B.world.sky.indoorLight }; });
    check(out.dist < 2 && !out.deck && out.light === 0, `on the street in front of the door (${out.dist.toFixed(2)} m)`);
  }

  // ---- shops
  if (only.includes('shop')) {
    for (const id of ['weapon-shop', 'rest-kacchi', 'clothes-shop']) {
      console.log(`--- shop ${id}`);
      check(await walkIn(id), `${id}: walked in`);
      await page.waitForTimeout(800);
      await shot(`shop-${id}`);
      await fps(id);
      await useSpot('counter');
      const opened = await wait(() => !document.getElementById('shop-panel').hidden, null, 4000);
      check(opened, `${id}: the shop panel opens at the counter inside`);
      console.log(`  panel: ${(await page.evaluate(() => document.querySelector('#shop-panel h2')?.textContent || '')).trim()}`);
      await shot(`shop-${id}-panel`);
      if (opened) await page.click('#shop-panel .panel-close');
      check(await walkOut(), `${id}: walked out`);
    }
  }

  // ---- classroom
  if (only.includes('class')) {
    console.log('--- class');
    check(await walkIn('breaking-biology'), 'walked into the Breaking Biology classroom');
    await page.waitForTimeout(1000);
    await shot('class-room');
    await fps('classroom');
    await useSpot('desk');
    check(await wait(() => !document.getElementById('class-mode').hidden, null, 5000), 'sitting at a desk opens Class Mode');
    check(await page.evaluate(() => !!window.BC.interiors.sitting && window.BC.player.frozen), 'Shoumik sits at the desk');
    const font = await page.evaluate(() => getComputedStyle(document.querySelector('#class-mode .panel')).fontFamily);
    check(/Noirrit|Hind Siliguri|Bengali/.test(font), `Class Mode in the Bangla font (${font})`);
    const lesson = await page.evaluate(() => window.BC.content.get('lessons').find((l) => l.active && l.institute === 'breaking-biology'));
    await page.click('[data-act="lessons"]');
    await page.click(`[data-act="lesson"][data-id="${lesson.id}"]`);
    const yt = await page.$eval('.class-youtube', (a) => ({ target: a.target })).catch(() => null);
    check(!yt || yt.target === '_blank', 'YouTube opens externally (new tab), never embedded');
    check(!(await page.$('iframe')), 'no iframe anywhere');
    const c0 = await cash();
    await page.click('[data-act="start"]');
    await page.waitForSelector('.class-question');
    const timer = await page.textContent('[data-timer]');
    check(/সেকেন্ড/.test(timer) && BN.test(timer), `timer in Bangla digits (${timer.trim()})`);
    // Answer every question right (money is added when the Lesson Check ends).
    for (let i = 0; i < lesson.questions.length; i++) {
      await page.waitForSelector('.class-question');
      const q = (await page.textContent('.class-question')).trim();
      const real = lesson.questions.find((x) => x.question === q);
      await page.click(`.class-option[data-id="${real.answer}"]`);
      if (i === 0) { check((await page.textContent('[data-feedback]')).includes('সঠিক!'), 'feedback "সঠিক!"'); await shot('class-question'); }
      await page.click('[data-act="next"]');
      if (await page.$('.class-score')) break;
    }
    await page.waitForSelector('.class-score', { timeout: 10000 }).catch(() => {});
    const paid = (await cash()) - c0;
    check(paid > 0, `right answers pay (৳${paid})`);
    await page.keyboard.press('Escape');
    check(await wait(() => document.getElementById('class-mode').hidden && !window.BC.interiors.sitting, null, 5000), 'closing Class Mode = he stands up again');
    check(await walkOut(), 'walked out of the classroom');
  }

  // ---- Police HQ
  if (only.includes('police')) {
    console.log('--- police');
    await page.evaluate(() => window.BC.economy.addCash(5000));
    await ev('wanted:set', { stars: 2 });
    await page.waitForTimeout(300);
    const c0 = await cash();
    await ev('player:busted', { stars: 2 });
    check(await wait(() => !document.getElementById('jail-mode').hidden, null, 20000), 'busted → the bail screen opens');
    const where = await page.evaluate(() => { const B = window.BC, I = B.interiors.inside, s = B.interiors.spot('bail'), p = B.player.position; return { id: I?.door.id, d: s ? Math.hypot(s.x - p.x, s.z - p.z) : -1 }; });
    check(where.id === 'police-hq' && where.d >= 0 && where.d < 0.5, `…at the Police HQ front desk (${where.id}, ${where.d.toFixed(2)} m)`);
    const txt = await page.textContent('#jail-mode .panel');
    check(BN.test(txt) && /জামিন/.test(txt), 'bail screen in Bangla with Bangla digits');
    await shot('police-desk-bail');
    const people = await page.evaluate(() => window.BC.interiors.inside.people.people.length);
    check(people >= 1, `officers inside the lobby (${people})`);
    await page.click('[data-act="pay"]');
    await page.waitForTimeout(800);
    const E = await page.evaluate(() => window.BC.config.get('economy').bail.perStar);
    check(c0 - (await cash()) === 2 * E, `paid bail ৳${2 * E} at the desk`);
    const free = await page.evaluate(() => ({ inside: window.BC.interiors.inside?.door.id, frozen: window.BC.player.frozen, paused: window.BC.paused }));
    check(free.inside === 'police-hq' && !free.frozen && !free.paused, 'free inside the lobby (walks out himself)');
    await page.waitForTimeout(800);
    await shot('police-lobby');
    await fps('police HQ');
    check(await walkOut(), 'walked out of Police HQ');
    // Walking in with stars = busted.
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.BC.events.emit('wanted:amnesty', { seconds: 0 }); });
    await ev('wanted:set', { stars: 1 });
    await page.waitForTimeout(300);
    await walkIn('police-hq');
    check(await wait(() => !document.getElementById('jail-mode').hidden, null, 20000), 'walking into Police HQ with a star = busted → bail screen at the desk');
    if (await page.$('#jail-mode:not([hidden]) [data-act="pay"]')) await page.click('[data-act="pay"]');
    await page.waitForTimeout(500);
    await walkOut();
  }

  // ---- stars inside a shop
  if (only.includes('stars')) {
    console.log('--- stars');
    await ev('wanted:clear');
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.BC.events.emit('wanted:amnesty', { seconds: 0 }); window.BC.config.get('economy').wanted.fadeSeconds = 3; });
    await ev('wanted:set', { stars: 2 });
    await page.waitForTimeout(300);
    check(await walkIn('gun-motijheel'), 'walked into a shop with 2 stars');
    const h0 = await page.evaluate(() => window.BC.player.health.value);
    await ev('player:damage', { amount: 30, by: 'police' });
    await ev('explosion', { x: 0, z: 0, radius: 1e5, power: 1 });
    await page.waitForTimeout(6000);
    const s = await page.evaluate(() => ({ h: window.BC.player.health.value, stars: document.querySelectorAll('.hud-stars span.on').length }));
    check(s.h === h0, 'safe inside: no damage');
    check(s.stars === 2, `stars do not fade inside (police wait at the door): ${s.stars}`);
    await walkOut();
    await ev('wanted:clear');
  }

  // ---- apartment
  if (only.includes('apartment')) {
    console.log('--- apartment');
    check(await walkIn('apt-lakeview'), 'walked into the apartment stairwell');
    await page.waitForTimeout(800);
    await shot('apartment-stairwell');
    await fps('stairwell');
    await useSpot('link');
    check(await wait(() => window.BC.interiors.inside?.index === 1 && !window.BC.interiors.busy, null, 8000), 'stairs → the flat upstairs');
    await page.waitForTimeout(800);
    await shot('apartment-flat');
    await fps('flat');
    await walkOut();
    check((await roomIndex()) === 0 && (await insideId()) === 'apt-lakeview', 'the flat door leads back down to the stairwell');
    check(await walkOut(), 'out of the building');
    check((await insideId()) === null, 'on the street again');
  }

  console.log(`FPS (${quality}, headless software rendering — compare only): ${fpsList.join(', ')}`);
  if (problems.length) { console.log('CONSOLE ERRORS:'); problems.forEach((p) => console.log('  ' + p)); }
  check(problems.length === 0, 'no console errors');
  await browser.close();
  server.close();
  console.log(fails.length ? `INTERIOR CHECK FAILED (${fails.length})` : 'INTERIOR CHECK PASSED');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
