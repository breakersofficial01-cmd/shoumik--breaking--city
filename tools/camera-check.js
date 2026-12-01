// Camera check (2026-12-01, black-flicker fix) — a tool for Claude sessions, not part of the game.
//
// Drives the chase camera like a fast car down real city streets lined with lamp posts, trees,
// signboards and fences (a scripted target that drives a loop of streets near the kerb at ~80 km/h
// and takes the corners at ~55 km/h, stepped at a
// fixed 1/45 s per frame like the owner's phone recording) and measures, every frame:
//   - the distance from the camera to the nearest thin prop collider (poles, trees, street lamps,
//     benches, LED frames, railings: boxes WITHOUT the CAMERA flag)
//   - the distance from the camera to the nearest wall (boxes WITH the CAMERA flag)
//   - the nearest mesh in view within 1.2 m of the lens (a fan of 28 short rays through the screen)
//   - "clipping frames": the camera closer than `--clip` metres (default 0.45 = near plane 0.3 m
//     + a pole's radius) to a prop — such a prop fills a big part of the screen for one frame
// Close frames are photographed (with the share of nearly-black pixels) into --out.
//
//   node tools/camera-check.js --three <dir of three@0.170.0> --out <folder> [--frames 900]
//        [--quality medium] [--extra "&camprops=0&lane=6.2"]  lane = metres left of the road's middle (kerb at 7)
//         (camprops=0 turns the prop clearance off: before/after)

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const threeDir = arg('three', null);
const outDir = arg('out', path.join(ROOT, 'shots'));
const frames = +arg('frames', 900);
const quality = arg('quality', 'medium');
const extra = arg('extra', '');
const clip = +arg('clip', 0.45);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.webmanifest': 'application/json' };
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
  fs.mkdirSync(outDir, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 400 } });
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('pageerror', (e) => problems.push(e.stack || e.message));
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
    const file = threeDir && path.join(threeDir, route.request().url().replace(/^.*three@[^/]+\//, ''));
    if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
  });
  await page.goto(`http://localhost:${server.address().port}${SUB}/?debug=1&autostart=1&quality=${quality}&hour=17${extra}`);
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  await page.evaluate(() => { const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; });
  // The tool needs THREE.Raycaster: borrow the game's own three.js module.
  await page.evaluate(async () => { const T = await import('three'); window.__Raycaster = T.Raycaster; });

  // Scripted "car": drives a loop of streets near the kerb (lane offset), turning at crossings
  // at speed so the camera swings wide like a player's would.
  await page.evaluate(({ frames, clip }) => {
    const g = window.BC, L = g.world.layout, rig = g.cameraRig, col = g.world.collision;
    const THREE = g.camera.constructor.__three || null;
    // Route: crossings (col,row) visited in order; the car keeps `lane` metres left of the road's middle.
    const route = [[3, 8], [6, 8], [6, 6], [9, 6], [9, 9], [5, 9], [5, 7], [3, 7], [3, 8], [6, 8]];
    const pts = route.map(([c, r]) => L.crossingCentre(c, r));
    const lane0 = +(new URLSearchParams(location.search).get('lane') || 6.2), speed = 22, turnSpeed = 15;
    let leg = 0, along = 0;
    const T = { position: { x: pts[0].x, y: 0, z: pts[0].z }, heading: 0, speed, T: { camera: 1 } };
    const dirOf = (i) => { const a = pts[i], b = pts[i + 1]; const d = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / d, z: (b.z - a.z) / d, d }; };
    T.heading = Math.atan2(dirOf(0).x, dirOf(0).z);
    rig.setTarget(T, 'driving', true, 1);
    let n = 0;
    const st = window.__cam = { n: 0, clipFrames: 0, wallClipFrames: 0, viewBlocked: 0, minProp: 99, minWall: 99, minView: 99, hitNames: {}, close: [], done: false, pauseFor: null };
    const near = (cx, cz, wantCamera) => {
      let best = 99;
      for (const id of col.query(cx - 3, cz - 3, cx + 3, cz + 3)) {
        const o = id * 5, b = col.boxes;
        if (!(b[o + 4] & 1)) continue;                                  // SOLID only
        if (b[o + 2] - b[o] > 40 || b[o + 3] - b[o + 1] > 40) continue;  // lakes, city edge
        const isCam = !!(b[o + 4] & 2);
        if (isCam !== wantCamera) continue;
        const dx = Math.max(b[o] - cx, 0, cx - b[o + 2]), dz = Math.max(b[o + 1] - cz, 0, cz - b[o + 3]);
        best = Math.min(best, Math.hypot(dx, dz));
      }
      return best;
    };
    // 3D: a fan of short rays through the screen; the nearest thing within 1.2 m of the lens.
    const ray = new g.camera.position.constructor();
    const Ray = window.__Raycaster;
    const rc = new Ray(); rc.far = 1.2; rc.near = 0;
    const ndc = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) ndc.push([-0.95 + i * (1.9 / 6), -0.9 + j * (1.8 / 3)]);
    const skip = (o) => { for (let p = o; p; p = p.parent) { if (p.visible === false) return true; if (/real-people|crowd|sky|rain|player|shoumik/i.test(p.name || '')) return true; } return false; };
    const view = () => {
      let best = 99, name = '';
      const objs = [];
      g.scene.traverseVisible((o) => { if ((o.isMesh || o.isInstancedMesh) && !o.isSkinnedMesh && !skip(o)) objs.push(o); });
      const cp = g.camera.position;
      const close = objs.filter((o) => { const s = o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); if (o.isInstancedMesh) return true; ray.copy(s.center).applyMatrix4(o.matrixWorld); return ray.distanceTo(cp) < s.radius * o.matrixWorld.getMaxScaleOnAxis() + 1.3; });
      for (const [x, y] of ndc) {
        rc.setFromCamera({ x, y }, g.camera);
        const h = rc.intersectObjects(close, false)[0];
        if (h && h.distance < best) { best = h.distance; name = h.object.name || h.object.parent?.name || h.object.type; }
      }
      return { best, name };
    };
    const orig = rig.update.bind(rig);
    rig.update = () => {
      if (st.done) return orig(1 / 45);
      const dt = 1 / 45;
      n++;
      // Follow the route: straight legs at `speed`, quarter turns round the crossing at turnSpeed.
      const D = dirOf(leg), next = leg + 1 < pts.length - 1 ? dirOf(leg + 1) : D;
      const turnR = 9, v = along > D.d - turnR * 1.2 ? turnSpeed : speed;
      along += v * dt;
      if (along >= D.d) { along -= D.d; leg = (leg + 1) % (pts.length - 1); }
      const C = dirOf(leg), a = pts[leg];
      let hx = C.x, hz = C.z;
      // Blend into the next leg's direction during the last turnR metres (a rounded corner).
      const N = leg + 1 < pts.length - 1 ? dirOf(leg + 1) : C;
      const k = Math.max(0, (along - (C.d - turnR)) / turnR);
      const px = a.x + C.x * along, pz = a.z + C.z * along;
      const lx = -C.z, lz = C.x;                               // left of the driving direction
      const lane = lane0 + 1.1 * Math.sin(n / 37) + 0.5 * Math.sin(n / 11); // hugging the kerb, swerving round traffic
      T.position.x = px + lx * lane + N.x * k * k * turnR * 0.5;
      T.position.z = pz + lz * lane + N.z * k * k * turnR * 0.5;
      hx = C.x * (1 - k) + N.x * k; hz = C.z * (1 - k) + N.z * k;
      T.heading = Math.atan2(hx, hz);
      T.speed = v;
      g.player.position.x = T.position.x; g.player.position.z = T.position.z;
      orig(dt);
      const c = g.camera.position;
      const dp = near(c.x, c.z, false), dw = near(c.x, c.z, true);
      const vw = view();
      st.n = n;
      st.minProp = Math.min(st.minProp, dp);
      st.minWall = Math.min(st.minWall, dw);
      st.minView = Math.min(st.minView, vw.best);
      if (dp < clip) st.clipFrames++;
      if (dw < 0.2) st.wallClipFrames++;
      const blocked = vw.best < 0.7;
      if (blocked) { st.viewBlocked++; st.hitNames[vw.name] = (st.hitNames[vw.name] || 0) + 1; }
      if ((dp < clip || dw < 0.2 || blocked) && st.close.length < 8 && !st.pauseFor && n % 3 === 0) { st.pauseFor = { n, dp, dw, view: vw.best, name: vw.name }; g.setPaused('camtest', true); }
      if (n >= frames) st.done = true;
    };
  }, { frames, clip });

  let shots = 0;
  const darkShare = async (file) => {
    // Share of nearly black pixels in the middle of the 3D view (HUD corners excluded).
    return page.evaluate(async (src) => {
      const img = new Image(); img.src = src; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      const d = x.getImageData(Math.floor(img.width * 0.2), Math.floor(img.height * 0.2), Math.floor(img.width * 0.6), Math.floor(img.height * 0.6)).data;
      let dark = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 45) dark++;
      return dark / (d.length / 4);
    }, `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`);
  };
  for (;;) {
    const s = await page.evaluate(() => window.__cam);
    if (s.pauseFor) {
      const file = path.join(outDir, `cam-${quality}${extra ? '-off' : ''}-${shots++}.png`);
      await page.screenshot({ path: file });
      const dark = await darkShare(file);
      await page.evaluate((dark) => { const st = window.__cam; st.close.push({ ...st.pauseFor, dark }); st.pauseFor = null; window.BC.setPaused('camtest', false); }, dark);
      continue;
    }
    if (s.done) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  const s = await page.evaluate(() => window.__cam);
  const stats = await page.evaluate(() => window.BC.cameraRig.stats || null);
  console.log(`frames ${s.n}: camera within ${clip} m of a prop in ${s.clipFrames} frames, within 0.2 m of a wall in ${s.wallClipFrames}`);
  console.log(`closest prop ${s.minProp.toFixed(2)} m, closest wall ${s.minWall.toFixed(2)} m, closest thing in view ${s.minView.toFixed(2)} m`);
  console.log(`view blocked (something within 0.7 m of the lens) in ${s.viewBlocked} frames:`, JSON.stringify(s.hitNames));
  for (const c of s.close) console.log(`  frame ${c.n}: prop ${c.dp.toFixed(2)} m, wall ${c.dw.toFixed(2)} m, in view ${c.view.toFixed(2)} m (${c.name}), dark pixels ${(c.dark * 100).toFixed(0)} %`);
  if (stats) console.log('  rig stats:', JSON.stringify(stats));
  console.log(problems.length ? `console errors:\n  ${problems.slice(0, 5).join('\n  ')}` : 'no console errors');
  await browser.close();
  server.close();
})();
