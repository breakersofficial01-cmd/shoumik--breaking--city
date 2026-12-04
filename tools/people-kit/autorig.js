// Static character models (no skeleton) → rigged crowd bodies like assets/people/mixamo/*.glb.
// For Claude sessions, not part of the game. 2026-12-04 (owner's citizen pack + police woman).
//
//   node tools/people-kit/autorig.js --three <three@0.170.0 dir> --src <folder of .glb> \
//        --out <work dir> [--recipes tools/people-kit/autorig.json] [--only id1,id2]
//
// Each recipe item: { id, src (file in --src), node (name of the node holding ONE character,
// optional), height (metres), sex, joints (optional overrides: bone → [x, y, z] as fractions of the
// height; x = the character's left), turn (degrees about y if it does not face +z), texSize }.
// Writes <out>/<id>.glb (+ <id>-joints.json). The in-page work is autorig-page.js; then simplify /
// compress exactly like Mixamo bodies (docs/HANDOFF.md §12w, §12z5).

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const threeDir = arg('three');
const srcDir = arg('src');
const outDir = path.resolve(arg('out', '.'));
const recipes = JSON.parse(fs.readFileSync(arg('recipes', path.join(__dirname, 'autorig.json')), 'utf8'));
const only = (arg('only', '') || '').split(',').filter(Boolean);
const MIME = { '.js': 'text/javascript' };

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body></body>'); return; }
  if (req.method === 'POST') {
    const ws = fs.createWriteStream(path.join(outDir, path.basename(u)));
    req.pipe(ws); ws.on('finish', () => res.end('ok')); return;
  }
  const roots = { '/three/': threeDir, '/src/': srcDir, '/tool/': __dirname, '/repo/': path.resolve(__dirname, '..', '..') };
  const pre = Object.keys(roots).find((p) => u.startsWith(p));
  const f = pre ? path.join(roots[pre], u.slice(pre.length)) : null;
  if (!f || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  if (!threeDir || !srcDir) { console.log('usage: --three <dir> --src <dir> --out <dir>'); process.exit(1); }
  fs.mkdirSync(outDir, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=8192'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[page error]', e.message));
  page.on('console', (m) => { const t = m.text(); if (!/GL Driver/.test(t)) console.log('[page]', t); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.addScriptTag({ type: 'importmap', content: JSON.stringify({ imports: { three: '/three/build/three.module.js', 'three/addons/': '/three/examples/jsm/' } }) });
  for (const item of recipes.items.filter((x) => !only.length || only.includes(x.id))) {
    const r = await page.evaluate(async (it) => (await import('/tool/autorig-page.js')).run(it), item);
    console.log(item.id, JSON.stringify(r));
  }
  await browser.close();
  server.close();
})();
