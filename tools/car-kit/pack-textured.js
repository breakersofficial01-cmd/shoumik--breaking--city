// Realistic textured cars (Sketchfab CC-BY downloads) → assets/vehicles/<id>.glb (2026-12-02).
// For Claude sessions, not part of the game. Recipe: tools/car-kit/textured.json.
//
//   node tools/car-kit/pack-textured.js --three <three@0.170.0 dir> --src <folder with the downloads> \
//        --cli <node_modules/.bin/gltf-transform> [--only classic-sedan] [--work <scratch dir>]
//
// Steps per car: the page (textured-page.js) merges the parts into Body / Paint / Wheel meshes with
// one texture atlas → gltf-transform simplify (recipe tris) → WebP atlas → meshopt compression → assets/vehicles/.
// Then register it in data/assets.json and give a type in data/vehicles.json a model block with
// "textured": true (src/entities/vehicles/realModels.js keeps the texture; see docs/HANDOFF.md §12w).

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const threeDir = arg('three');
const srcDir = arg('src');
const cli = arg('cli', 'gltf-transform');
const work = path.resolve(arg('work', fs.mkdtempSync(path.join(os.tmpdir(), 'cars-'))));
const only = (arg('only', '') || '').split(',').filter(Boolean);
const recipe = JSON.parse(fs.readFileSync(path.join(__dirname, 'textured.json'), 'utf8')).cars;

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body></body>'); return; }
  if (req.method === 'POST') {
    const ws = fs.createWriteStream(path.join(work, path.basename(u)));
    req.pipe(ws); ws.on('finish', () => res.end('ok')); return;
  }
  const roots = { '/three/': threeDir, '/src/': srcDir, '/tool/': __dirname };
  const pre = Object.keys(roots).find((p) => u.startsWith(p));
  const f = pre ? path.join(roots[pre], u.slice(pre.length)) : null;
  if (!f || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  if (!threeDir || !srcDir) { console.log('usage: --three <dir> --src <dir> --cli <gltf-transform>'); process.exit(1); }
  fs.mkdirSync(work, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--js-flags=--max-old-space-size=8192'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[page error]', e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.addScriptTag({ type: 'importmap', content: JSON.stringify({ imports: { three: '/three/build/three.module.js', 'three/addons/': '/three/examples/jsm/' } }) });
  for (const [id, R] of Object.entries(recipe)) {
    if (only.length && !only.includes(id)) continue;
    const r = await page.evaluate(async (R) => (await import('/tool/textured-page.js')).pack(R), { ...R, id });
    console.log(id, JSON.stringify(r));
    const raw = path.join(work, `${id}.glb`), low = path.join(work, `${id}.low.glb`);
    const ratio = Math.min(1, R.tris / Math.max(1, r.kept));
    // The page writes unshared vertices: weld first, or simplify cannot merge anything.
    const welded = path.join(work, `${id}.weld.glb`);
    execFileSync(cli, ['weld', raw, welded], { stdio: 'ignore' });
    // R.error: how far (share of the model size) simplify may move the surface; raise it for
    // very dense scans like the rickshaw (default 0.002).
    if (R.sloppy) {
      // Dense 3D scans (rickshaw, CNG, bicycle): seam-blind reduction, see ./sloppy.mjs.
      execFileSync(process.execPath, [path.join(__dirname, 'sloppy.mjs'), path.dirname(path.resolve(threeDir)), welded, low, String(R.tris)], { stdio: 'inherit' });
    } else {
      execFileSync(cli, ['simplify', welded, low, '--ratio', String(ratio), '--error', String(R.error || 0.002)], { stdio: 'ignore' });
    }
    const out = path.join(ROOT, 'assets/vehicles', `${id}.glb`);
    const webp = path.join(work, `${id}.webp.glb`);
    execFileSync(cli, ['webp', low, webp, '--quality', '82'], { stdio: 'ignore' }); // atlas PNG → WebP
    execFileSync(cli, ['meshopt', webp, out], { stdio: 'ignore' });
    console.log(`  → ${path.relative(ROOT, out)} ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
  }
  await browser.close();
  server.close();
})();
