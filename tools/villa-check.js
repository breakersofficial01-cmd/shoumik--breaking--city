// Shoumik Villa check (owner request 2026-12-01) — a tool for Claude sessions, not part of the game.
// Boots the game headless and:
//   outside  photos of the villa from the gate (day + night): house, garden, name + logo plates
//   enter    walk through the front door → inside (indoor camera, interior:changed); 3 wanted
//            stars outside → walking in clears them (owner: all stars)
//   rest     hurt him, sit on the sofa (E) → health goes up; the seat bar shows
//   tv       Watch TV → camera in front of the TV, the YouTube app sits over the TV picture;
//            tabs (channel uploads, trending), NO search box (owner 2026-12-02), play a video
//            (YouTube's player iframe), Back, full screen, Shorts tabs (the channel's UUSH playlist,
//            tall cards, ▲ / ▼ flip), Popular Shorts (the game's own strict short search, cached on the
//            phone), the quota message, Power
//            (YouTube is NOT contacted: every googleapis / ytimg / youtube request is answered here)
//   sleep    bed → Sleep → clock +8 h, full health, home = the villa, game saved; TV logo photo
// and fails on any console error.
//
//   node tools/villa-check.js --three <dir of three@0.170.0> --out <folder> [--quality medium] [--only outside,enter,rest,tv,sleep]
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
const only = arg('only', 'outside,enter,rest,tv,sleep').split(',');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json' };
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

// ---- fake YouTube (so the check never spends the owner's quota and works offline)
const COLORS = ['#c0392b', '#1e6f9f', '#27ae60', '#8e44ad', '#e67e22', '#16a085', '#d35400', '#2c3e50'];
const fakeVideos = (prefix, n) => Array.from({ length: n }, (_, i) => ({
  id: `${prefix}${String(i).padStart(2, '0')}`.padEnd(11, 'x').slice(0, 11),
  title: `${prefix} video number ${i + 1} — a long title that wraps onto two lines`,
  channel: prefix === 'bsch' ? 'Breaking School' : prefix === 'trnd' ? 'Trending Channel' : prefix === 'shrt' ? 'Shorts Channel' : 'Popular Shorts Channel',
}));
const snippet = (v) => ({ title: v.title, channelTitle: v.channel, videoOwnerChannelTitle: v.channel, publishedAt: '2026-11-30T10:00:00Z', thumbnails: { medium: { url: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg` } } });
const api = { calls: [], quota: false };

async function fakeYouTube(page) {
  await page.route(/www\.googleapis\.com\/youtube\/v3\//, (route) => {
    const u = new URL(route.request().url());
    const kind = u.pathname.split('/').pop();
    api.calls.push(`${kind}:${u.searchParams.get('q') || u.searchParams.get('playlistId') || u.searchParams.get('videoCategoryId') || 'trending'}`);
    if (kind === 'search') api.lastSearch = Object.fromEntries(u.searchParams);
    if (!u.searchParams.get('key')) return route.fulfill({ status: 403, body: '{}' });
    if (kind === 'search' && api.quota) {
      return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: { code: 403, message: 'quota', errors: [{ reason: 'quotaExceeded' }] } }) });
    }
    let body;
    if (kind === 'playlistItems') body = { items: fakeVideos(/^UUSH/.test(u.searchParams.get('playlistId')) ? 'shrt' : 'bsch', 12).map((v) => ({ snippet: { ...snippet(v), resourceId: { videoId: v.id } }, status: { privacyStatus: 'public' } })), nextPageToken: 'P2' };
    else if (kind === 'videos') body = { items: fakeVideos('trnd', 8).map((v) => ({ id: v.id, snippet: snippet(v), status: { embeddable: true } })) };
    else if (kind === 'search') body = { items: fakeVideos('popl', 8).map((v) => ({ id: { videoId: v.id }, snippet: snippet(v) })) };
    else body = { items: [] };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.route(/i\.ytimg\.com\//, (route) => {
    const id = route.request().url().split('/vi/')[1]?.split('/')[0] || 'x';
    const c = COLORS[[...id].reduce((s, ch) => s + ch.charCodeAt(0), 0) % COLORS.length];
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="${c}"/><text x="160" y="100" font-size="28" fill="#fff" text-anchor="middle" font-family="sans-serif">${id}</text></svg>` });
  });
  await page.route(/youtube(-nocookie)?\.com\/embed\//, (route) => {
    const id = route.request().url().split('/embed/')[1].split('?')[0];
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: `<meta charset="utf-8"><body style="margin:0;background:#111;color:#fff;font:28px sans-serif;display:flex;align-items:center;justify-content:center;height:100vh">▶ YouTube player: ${id}</body>` });
  });
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } });
  const problems = [];
  const fails = [];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
  page.on('console', (m) => {
    // The fake "quota used up" answer (403 from googleapis) is logged by the browser on purpose.
    const expected = /googleapis\.com/.test(m.location()?.url || '') && /403/.test(m.text());
    if (m.type() === 'error' && !expected) problems.push(m.text());
    if (/villa/.test(m.text())) console.log('  game:', m.text());
  });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  if (threeDir) {
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const file = path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }
  await fakeYouTube(page);
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=12`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 120000 });
  await page.evaluate(() => {
    const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none';
    window.__stars = 0;
    window.BC.events.on('wanted:changed', ({ stars }) => { window.__stars = stars || 0; });
  });
  const wait = (fn, a, timeout = 60000) => page.waitForFunction(fn, a, { timeout, polling: 200 }).then(() => true, () => false);
  const sleep = (ms) => page.waitForTimeout(ms);
  const shot = (name) => page.screenshot({ path: path.join(outDir, `villa-${name}.png`) });
  const ev = (name, payload) => page.evaluate(({ name, payload }) => window.BC.events.emit(name, payload), { name, payload });
  const key = async (code, ms = 120) => { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); };
  // Teleport to a LOCAL villa point (x, z) facing local heading h (0 = towards the gate).
  const goLocal = (x, z, h) => page.evaluate(({ x, z, h }) => {
    const s = window.BC.villa.site, c = Math.cos(s.angle), n = Math.sin(s.angle);
    window.BC.events.emit('player:teleport', { x: s.cx + x * c + z * n, z: s.cz - x * n + z * c, heading: s.angle + h });
  }, { x, z, h });
  const health = () => page.evaluate(() => window.BC.player.health.value);

  check(await page.evaluate(() => !!window.BC.villa), 'villa feature is running');
  check(await page.evaluate(() => window.BC.world.landmarks.sites.some((s) => s.id === 'shoumik-villa')), 'villa landmark built in Dhanmondi');

  if (only.includes('outside')) {
    await goLocal(0, 44, Math.PI);
    await sleep(2500);
    await shot('outside-gate');
    await goLocal(-14, 30, Math.PI * 0.85);
    await sleep(1500);
    await shot('outside-garden');
    await ev('time:set', { hour: 20.5 });
    await goLocal(0, 44, Math.PI);
    await sleep(2500);
    await shot('outside-night');
    await ev('time:set', { hour: 12 });
  }

  if (only.includes('enter') || only.includes('rest') || only.includes('tv') || only.includes('sleep')) {
    await goLocal(0, 12, Math.PI);
    await ev('wanted:set', { stars: 3 });
    await wait(() => window.__stars >= 3, null, 10000);
    check(await page.evaluate(() => window.__stars) >= 3, '3 wanted stars outside');
    await page.keyboard.down('KeyW');
    const inOk = await wait(() => window.BC.villa.inside, null, 30000);
    await page.keyboard.up('KeyW');
    check(inOk, 'walked through the front door into the villa');
    await sleep(1200);
    check(await page.evaluate(() => window.__stars) === 0, 'walking in cleared the wanted stars (safe house)');
    check(await page.evaluate(() => window.BC.cameraRig.mode === window.BC.config.get('villa').camera), 'indoor camera on');
    await goLocal(-2, 6, Math.PI * 0.9);
    await sleep(1200);
    await shot('inside-living');
    await goLocal(-4, -4.5, Math.PI * 0.85);
    await sleep(1200);
    await shot('inside-bedroom');
  }

  if (only.includes('rest') || only.includes('tv')) {
    await ev('player:damage', { amount: 60 });
    const h0 = await health();
    await goLocal(6, 3.6, Math.PI);
    await sleep(400);
    check(await page.evaluate(() => !!window.BC.villa.life.nearSeat(window.BC.player.position)), 'standing next to the sofa');
    await key('KeyE');
    check(await wait(() => window.BC.villa.life.seat?.id === 'sofa', null, 5000), 'E → sitting on the sofa');
    check(await page.evaluate(() => !document.querySelector('.villa-seatbar').hidden), 'seat bar shows (Watch TV / Stand up)');
    // Headless runs in slow motion (software rendering), so wait in GAME time, not real time.
    await wait((h) => window.BC.player.health.value > h + 5, h0, 60000);
    const h1 = await health();
    check(h1 > h0 + 5, `resting heals (${h0.toFixed(0)} → ${h1.toFixed(0)})`);
    await shot('sofa');
  }

  if (only.includes('tv')) {
    await page.click('.villa-seatbar button[data-act="tv"]');
    check(await wait(() => window.BC.villa.watching === 'living', null, 5000), 'Watch TV → watching the living-room TV');
    check(await wait(() => document.querySelectorAll('.villa-tv .tv-card').length >= 6, null, 15000), 'home tab lists the Breaking School uploads');
    check(api.calls.some((c) => c.startsWith('playlistItems:UUILQlqjO8kLwSV-n_QiG-uQ')), 'uploads asked for with the Breaking School uploads playlist');
    await sleep(600);
    const rect = await page.evaluate(() => { const r = document.querySelector('.villa-tv .tv-screen').getBoundingClientRect(); return { w: r.width, h: r.height, x: r.left, y: r.top }; });
    check(rect.w > 600 && rect.w < 1100 && Math.abs(rect.w / rect.h - 16 / 9) < 0.12, `TV app sits on the TV picture (${rect.w.toFixed(0)}×${rect.h.toFixed(0)} at ${rect.x.toFixed(0)},${rect.y.toFixed(0)})`);
    await shot('tv-home');
    await page.click('.villa-tv .tv-tab[data-row="trending"]');
    check(await wait(() => [...document.querySelectorAll('.villa-tv .tv-channel')].some((e) => /Trending/.test(e.textContent)), null, 10000), 'Trending tab shows trending videos');
    check(!(await page.$('.villa-tv input, .villa-tv .tv-search, .villa-tv .tv-chip')), 'no search box and no search chips (players cannot search)');
    await page.click('.villa-tv .tv-card[data-i="0"]');
    check(await wait(() => /\/embed\/trnd00xxxxx/.test(document.querySelector('.villa-tv .tv-player iframe')?.src || ''), null, 5000), 'tapping a card plays it in the YouTube player');
    check(await page.evaluate(() => document.querySelector('.villa-tv .tv-player iframe').src.startsWith('https://www.youtube-nocookie.com/embed/')), 'player uses youtube-nocookie.com');
    check(!(await page.$('.villa-tv .tv-flip')), 'a normal video has no Shorts ▲ / ▼');
    await sleep(1200);
    await shot('tv-playing');
    await page.click('.villa-tv .tv-remote button[data-act="full"]');
    await sleep(500);
    const full = await page.evaluate(() => document.querySelector('.villa-tv .tv-screen').getBoundingClientRect().width);
    check(full >= 1090, 'full screen fills the window');
    await shot('tv-full');
    await page.click('.villa-tv .tv-remote button[data-act="full"]');
    await page.click('.villa-tv .tv-remote button[data-act="back"]');
    check(await wait(() => !document.querySelector('.villa-tv .tv-player iframe') && document.querySelectorAll('.villa-tv .tv-card').length > 0, null, 5000), 'Back stops the video and shows the list again');
    // Shorts of our channel: YouTube's Shorts playlist of the channel (UC → UUSH), tall cards.
    await page.click('.villa-tv .tv-tab[data-row="bs-shorts"]');
    check(await wait(() => document.querySelectorAll('.villa-tv .tv-grid.shorts .tv-card').length >= 6, null, 10000), 'Breaking School Shorts tab shows tall Shorts cards');
    check(api.calls.some((c) => c === 'playlistItems:UUSHILQlqjO8kLwSV-n_QiG-uQ'), "Shorts asked for with the channel's Shorts playlist (1 unit)");
    await shot('tv-shorts');
    await page.click('.villa-tv .tv-card[data-i="0"]');
    check(await wait(() => /\/embed\/shrt00xxxxx/.test(document.querySelector('.villa-tv .tv-player iframe')?.src || ''), null, 5000), 'a Short plays');
    await page.click('.villa-tv .tv-flip button[data-act="next"]');
    check(await wait(() => /\/embed\/shrt01xxxxx/.test(document.querySelector('.villa-tv .tv-player iframe')?.src || ''), null, 5000), '▼ = the next Short');
    await page.keyboard.press('ArrowUp');
    check(await wait(() => /\/embed\/shrt00xxxxx/.test(document.querySelector('.villa-tv .tv-player iframe')?.src || ''), null, 5000), '↑ key = the previous Short');
    await shot('tv-short-playing');
    await page.click('.villa-tv .tv-remote button[data-act="back"]');
    check(await wait(() => !document.querySelector('.villa-tv .tv-player iframe') && document.querySelectorAll('.villa-tv .tv-grid.shorts .tv-card').length > 0, null, 5000), 'one Back from a Short = the Shorts list');
    // Popular Shorts in Bangladesh: the game's own fixed search (strict, short videos), cached.
    const s0 = api.calls.length;
    await page.click('.villa-tv .tv-tab[data-row="popular-shorts"]');
    check(await wait(() => [...document.querySelectorAll('.villa-tv .tv-channel')].some((e) => /Popular Shorts/.test(e.textContent)), null, 10000), 'Popular Shorts tab lists Shorts');
    const ls = api.lastSearch || {};
    check(ls.videoDuration === 'short' && ls.safeSearch === 'strict' && ls.regionCode === 'BD' && ls.q === '#shorts', `Popular Shorts = short videos, safe search strict, Bangladesh (${ls.videoDuration}, ${ls.safeSearch}, ${ls.regionCode})`);
    check(api.calls.slice(s0).filter((c) => c.startsWith('search:')).length === 1, 'Popular Shorts asked YouTube once');
    check(!(await page.$('.villa-tv .tv-more')), 'Popular Shorts has no "more" button (one page, saves quota)');
    await shot('tv-popular-shorts');
    await page.click('.villa-tv .tv-tab[data-row="trending"]');
    await sleep(500);
    const n0 = api.calls.length;
    await page.click('.villa-tv .tv-tab[data-row="popular-shorts"]');
    await sleep(800);
    check(api.calls.length === n0, 'Popular Shorts again comes from the phone cache (no quota used)');
    // Quota used up → friendly message (cache cleared so the tab really asks YouTube).
    api.quota = true;
    await page.evaluate(() => { localStorage.removeItem('bc.tv.cache.v1'); window.BC.villa.tv.yt.cache = {}; });
    await page.click('.villa-tv .tv-tab[data-row="trending"]');
    await page.click('.villa-tv .tv-tab[data-row="popular-shorts"]');
    check(await wait(() => /resting|বিশ্রামে/.test(document.querySelector('.villa-tv .tv-msg')?.textContent || ''), null, 8000), 'quota used up → "this tab is resting" message');
    api.quota = false;
    await shot('tv-quota');
    await page.click('.villa-tv .tv-remote button[data-act="power"]');
    check(await wait(() => window.BC.villa.watching === null && document.querySelector('.villa-tv').hidden, null, 5000), 'Power → TV off, back on the sofa');
    check(await page.evaluate(() => !document.querySelector('.villa-seatbar').hidden && !!window.BC.villa.life.seat), 'still sitting, seat bar back');
    await sleep(800);
    await shot('tv-off');
    await key('Space');
    check(await wait(() => !window.BC.villa.life.seat, null, 5000), 'Jump → stood up');
  }

  if (only.includes('sleep')) {
    await ev('player:damage', { amount: 50 });
    const hour0 = await page.evaluate(() => window.BC.clock.hour);
    await goLocal(-7, -6.0, 0);
    await sleep(400);
    await key('KeyE');
    check(await wait(() => window.BC.villa.life.seat?.id === 'bed', null, 5000), 'E → sitting on the bed');
    check(await page.evaluate(() => !!document.querySelector('.villa-seatbar button[data-act="sleep"]')), 'bed offers Sleep');
    await page.click('.villa-seatbar button[data-act="sleep"]');
    await sleep(1600);
    await shot('sleeping');
    check(await wait(() => !window.BC.villa.life.sleeping, null, 10000), 'woke up');
    const after = await page.evaluate(() => ({ hour: window.BC.clock.hour, health: window.BC.player.health.value, max: window.BC.player.health.max, home: window.BC.save.data.home }));
    const jumped = ((after.hour - hour0 + 24) % 24);
    check(jumped > 7.5 && jumped < 9, `clock jumped ~8 hours (${hour0.toFixed(1)} → ${after.hour.toFixed(1)})`);
    check(after.health >= after.max - 0.5, 'full health after sleeping');
    check(after.home?.id === 'shoumik-villa', 'the villa is now the home (spawn point)');
    await page.click('.villa-seatbar button[data-act="tv"]');
    check(await wait(() => window.BC.villa.watching === 'bedroom', null, 5000), 'bedroom TV works too');
    await page.click('.villa-tv .tv-remote button[data-act="power"]');
    await key('Space');
    await goLocal(-7, -5.8, 0);
    await sleep(1500);
    await shot('bedroom-tv-logo');
  }

  check(problems.length === 0, `no console errors${problems.length ? `:\n  ${problems.slice(0, 8).join('\n  ')}` : ''}`);
  await browser.close();
  server.close();
  console.log(fails.length ? `VILLA CHECK FAILED (${fails.length})` : 'VILLA CHECK PASSED');
  process.exit(fails.length ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
