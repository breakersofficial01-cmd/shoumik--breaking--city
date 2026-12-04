// Mixamo characters (owner's FBX downloads, T-pose, "With Skin") → small GLBs for the crowd.
// For Claude sessions, not part of the game.
//
//   node tools/people-kit/pack-mixamo.js --three <three@0.170.0 dir> --fbx <folder of .fbx> \
//        --out <work dir> [--mode info|export] [--tex 512] [--only a.fbx,b.fbx]
//
// info   – prints triangles, meshes, materials and textures of each FBX.
// export – writes <out>/<name>.glb: ONE skinned mesh (all body parts merged, one colour atlas),
//          the Mixamo skeleton (bones renamed "mixamorig:Hips" → "mixamorigHips", the same names
//          as assets/shoumik/shoumik.glb, so Shoumik's clips play on it with no retargeting),
//          metres, soles at y = 0, facing +z. No animation clips (the game reuses Shoumik's).
// The in-page work is tools/people-kit/mixamo-page.js. Then simplify + compress: see
// docs/HANDOFF.md §12w.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const threeDir = arg('three');
const fbxDir = arg('fbx');
const outDir = path.resolve(arg('out', '.'));
const mode = arg('mode', 'info');
const texSize = Number(arg('tex', 512));
const only = (arg('only', '') || '').split(',').filter(Boolean);
// Standing height in metres per file (default 1.75): --heights '{"medea.fbx":1.66}'
const heights = JSON.parse(arg('heights', '{}'));
// Textures by material name when the FBX points at missing files: --textures 'police_{mat}_diffuse.png'
const texPattern = arg('textures', '');
const MIME = { '.js': 'text/javascript' };

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body></body>'); return; }
  if (req.method === 'POST') {
    const ws = fs.createWriteStream(path.join(outDir, path.basename(u)));
    req.pipe(ws); ws.on('finish', () => res.end('ok')); return;
  }
  const roots = { '/three/': threeDir, '/fbx/': fbxDir, '/tool/': __dirname, '/repo/': path.resolve(__dirname, '..', '..') };
  const pre = Object.keys(roots).find((p) => u.startsWith(p));
  const f = pre ? path.join(roots[pre], u.slice(pre.length)) : null;
  if (!f || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  if (!threeDir || !fbxDir) { console.log('usage: --three <dir> --fbx <dir> --out <dir> [--mode info|export]'); process.exit(1); }
  fs.mkdirSync(outDir, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=8192'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[page error]', e.message));
  page.on('console', (m) => { const t = m.text(); if (!/FBXLoader/.test(t)) console.log('[page]', t); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.addScriptTag({ type: 'importmap', content: JSON.stringify({ imports: { three: '/three/build/three.module.js', 'three/addons/': '/three/examples/jsm/' } }) });
  let files = fs.readdirSync(fbxDir).filter((f) => /\.fbx$/i.test(f)).sort();
  if (only.length) files = files.filter((f) => only.includes(f));
  for (const f of files) {
    const r = await page.evaluate(async ({ name, mode, texSize, height, texPattern }) => {
      const mod = await import('/tool/mixamo-page.js');
      return mod.run(name, mode, texSize, height, texPattern);
    }, { name: f, mode, texSize, height: heights[f], texPattern });
    console.log(f, JSON.stringify(r));
  }
  await browser.close();
  server.close();
})();
