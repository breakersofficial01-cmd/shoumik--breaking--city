// Packs the Kenney City Kit Commercial / Suburban / Industrial buildings (CC0) into one small GLB
// per pack for Roadmap 2 G2 (assets/city/kenney-<pack>.glb). Recipes: tools/building-kit/buildings.json.
//
// For every model:
//   - the kit's palette texture is baked into vertex colours (linear) — the game needs no texture
//   - triangles are sorted into three child meshes:
//       <name>        body  (roofs, trims, doors: drawn as they are)
//       <name>__wall   light plaster walls (the game tints them with the district palette colour)
//       <name>__glass  blue windows (the game makes them reflective and lights some at night)
//   - it is MEASURED with rays (three.js Raycaster); the numbers are saved in the body mesh's
//     extras (GLTF → userData in the game):
//       wall  [x0, x1, z0, z1]  the real wall planes at ground-floor height (probe.wallY); the game
//                               stretches THIS box onto the building footprint, so the walls sit
//                               exactly on the collision box (S11 doors stay on the wall)
//       h                       full height;   roofY  height of the flat roof (median hit)
//       flat                    true when most of the roof is flat (rooftop details allowed)
//       spots [[u, v]...]       free flat roof points (u, v in 0..1 across the wall box)
//   - it is moved so the wall box is centred on x/z = 0 and the model stands on y = 0
//     (units stay kit units; the game scales every building to its footprint anyway)
//
//   node tools/building-kit/pack-buildings.js --three <three@0.170.0 dir> --kits <folder with the
//        Kenney downloads> [--only commercial] [--shot <folder>]
// then: node tools/compress-models.js --cli <gltf-transform>   (meshopt, like every GLB)
// --shot saves <pack>.png: every model in a row seen from the front (+z), walls tinted orange and
// glass blue, so you can check the sorting and that the doors face the camera.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const threeDir = arg('three');
const kitsDir = arg('kits');
const shotDir = arg('shot', null);
const only = arg('only', null);
const R = JSON.parse(fs.readFileSync(path.join(__dirname, 'buildings.json'), 'utf8'));
const MIME = { '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png' };
let target = null;

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body style="margin:0"></body>'); return; }
  if (req.method === 'POST') {
    const ws = fs.createWriteStream(u.startsWith('/shot/') ? path.join(shotDir, u.slice(6)) : target);
    req.pipe(ws); ws.on('finish', () => res.end('ok')); return;
  }
  const f = u.startsWith('/three/') ? path.join(threeDir, u.slice(7)) : u.startsWith('/kits/') ? path.join(kitsDir, u.slice(6)) : null;
  if (!f || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  if (!threeDir || !kitsDir) { console.log('usage: --three <dir> --kits <dir with city-kit-commercial etc.>'); process.exit(1); }
  if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 500 } });
  page.on('pageerror', (e) => console.log('[page error]', e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.addScriptTag({ type: 'importmap', content: JSON.stringify({ imports: { three: '/three/build/three.module.js', 'three/addons/': '/three/examples/jsm/' } }) });

  for (const [id, pack] of Object.entries(R.packs)) {
    if (only && !only.split(',').includes(id)) continue;
    target = path.join(ROOT, pack.out);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const report = await page.evaluate(async ({ id, pack, probe, wantShot }) => {
      const THREE = await import('three');
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const { mergeGeometries, mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
      const loader = new GLTFLoader();
      const pixels = new Map();
      const readTex = (tex) => {
        if (pixels.has(tex.image)) return pixels.get(tex.image);
        const c = document.createElement('canvas'); c.width = tex.image.width; c.height = tex.image.height;
        const g = c.getContext('2d'); g.drawImage(tex.image, 0, 0);
        const p = { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
        pixels.set(tex.image, p); return p;
      };
      const toLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
      const hsl = {};
      const swaps = (pack.swap || []).map((s) => ({ ...s, ref: new THREE.Color(s.from), to: new THREE.Color(s.to) }));
      const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

      // Sort one sRGB palette colour: 0 body, 1 wall (light grey plaster), 2 glass (blue window).
      const classify = (r, g, b) => {
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (b - r > 30 && g > r && b > 150) return 2;
        if (mx - mn <= 22 && mn >= 175) return 1;
        return 0;
      };

      const root = new THREE.Group(); root.name = `kit-${id}`;
      const report = [];
      for (const entry of pack.models) {
        const rec = typeof entry === 'string' ? { file: entry } : entry;
        const scene = (await loader.loadAsync(`/kits/${pack.kit}/Models/GLB format/${rec.file}.glb`)).scene;
        scene.rotation.y = (rec.rotY || 0) * Math.PI / 180;
        scene.updateMatrixWorld(true);
        const parts = [[], [], []];
        const probeMeshes = [];
        scene.traverse((o) => {
          if (!o.isMesh) return;
          const m = Array.isArray(o.material) ? o.material[0] : o.material;
          const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
          probeMeshes.push(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
          const ng = g.index ? g.toNonIndexed() : g;
          const n = ng.attributes.position.count;
          const uv = ng.attributes.uv;
          const tex = m.map ? readTex(m.map) : null;
          const col = new Float32Array(n * 3);
          const cls = new Uint8Array(n);
          const c = new THREE.Color();
          for (let i = 0; i < n; i++) {
            let rgb = [255, 255, 255];
            if (tex && uv) {
              const x = Math.min(tex.w - 1, Math.max(0, Math.floor((uv.getX(i) % 1 + 1) % 1 * tex.w)));
              const y = Math.min(tex.h - 1, Math.max(0, Math.floor((uv.getY(i) % 1 + 1) % 1 * tex.h)));
              const k = (y * tex.w + x) * 4;
              rgb = [tex.data[k], tex.data[k + 1], tex.data[k + 2]];
            }
            c.setRGB(toLin(rgb[0] / 255) * m.color.r, toLin(rgb[1] / 255) * m.color.g, toLin(rgb[2] / 255) * m.color.b);
            c.getHSL(hsl);
            let swapped = false;
            for (const s of swaps) {
              const hue = hsl.h * 360;
              if (hue >= s.hue[0] && hue <= s.hue[1] && hsl.s > (s.minSat ?? 0.25)) {
                const k = lum(c) / Math.max(0.01, lum(s.ref));
                c.copy(s.to).multiplyScalar(Math.min(1.5, k));
                swapped = true;
              }
            }
            cls[i] = swapped ? 0 : classify(rgb[0], rgb[1], rgb[2]);
            col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
          }
          const pos = ng.attributes.position.array, nor = ng.attributes.normal.array;
          for (let part = 0; part < 3; part++) {
            const P = [], N = [], C = [];
            for (let t = 0; t < n; t += 3) {
              // A triangle goes where most of its corners are.
              const votes = [0, 0, 0]; votes[cls[t]]++; votes[cls[t + 1]]++; votes[cls[t + 2]]++;
              const best = votes[1] >= 2 ? 1 : votes[2] >= 2 ? 2 : votes[0] >= 2 ? 0 : cls[t];
              if (best !== part) continue;
              for (let k = t * 3; k < t * 3 + 9; k++) { P.push(pos[k]); N.push(nor[k]); C.push(col[k]); }
            }
            if (!P.length) continue;
            const b = new THREE.BufferGeometry();
            b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
            b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
            b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
            parts[part].push(b);
          }
        });

        // --- Measure with rays ---
        const bb = new THREE.Box3();
        for (const pm of probeMeshes) { pm.geometry.computeBoundingBox(); bb.union(pm.geometry.boundingBox); }
        const ray = new THREE.Raycaster();
        const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
        const wallY = bb.min.y + probe.wallY;
        // 9 horizontal rays across the middle of one side, from outside inwards → median wall plane.
        const sideHits = (dir, from, along) => {
          const hits = [];
          for (let k = 1; k <= 9; k++) {
            const t = 0.2 + 0.6 * k / 10;
            const o = new THREE.Vector3();
            if (along === 'x') o.set(bb.min.x + (bb.max.x - bb.min.x) * t, wallY, from);
            else o.set(from, wallY, bb.min.z + (bb.max.z - bb.min.z) * t);
            ray.set(o, dir); ray.far = 100;
            const h = ray.intersectObjects(probeMeshes, false)[0];
            if (h) hits.push(along === 'x' ? h.point.z : h.point.x);
          }
          return median(hits);
        };
        const pad = 1;
        const wall = [
          sideHits(new THREE.Vector3(1, 0, 0), bb.min.x - pad, 'z') ?? bb.min.x,
          sideHits(new THREE.Vector3(-1, 0, 0), bb.max.x + pad, 'z') ?? bb.max.x,
          sideHits(new THREE.Vector3(0, 0, 1), bb.min.z - pad, 'x') ?? bb.min.z,
          sideHits(new THREE.Vector3(0, 0, -1), bb.max.z + pad, 'x') ?? bb.max.z,
        ];
        // Open ground floors (pillars) measure far too small: then use the outer box instead.
        if (wall[1] - wall[0] < (bb.max.x - bb.min.x) * 0.7) { wall[0] = bb.min.x; wall[1] = bb.max.x; }
        if (wall[3] - wall[2] < (bb.max.z - bb.min.z) * 0.7) { wall[2] = bb.min.z; wall[3] = bb.max.z; }
        const cx = (wall[0] + wall[1]) / 2, cz = (wall[2] + wall[3]) / 2;
        // Roof: rays straight down on a grid inside the wall box.
        const G = probe.roofGrid;
        const roofHits = [];
        for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
          const u = (a + 0.5) / G, v = (b + 0.5) / G;
          const x = wall[0] + (wall[1] - wall[0]) * u, z = wall[2] + (wall[3] - wall[2]) * v;
          ray.set(new THREE.Vector3(x, bb.max.y + 1, z), new THREE.Vector3(0, -1, 0)); ray.far = 100;
          const h = ray.intersectObjects(probeMeshes, false)[0];
          if (h) roofHits.push({ u, v, y: h.point.y, up: Math.abs(h.face.normal.y) > 0.95 });
        }
        const flatHits = roofHits.filter((h) => h.up);
        // The main roof = the HIGHEST level that holds at least a fifth of the grid (not a porch).
        const levels = new Map();
        for (const h of flatHits) { const k = Math.round(h.y * 50); levels.set(k, (levels.get(k) || 0) + 1); }
        let roofY = bb.max.y;
        const big = [...levels.entries()].filter(([, n]) => n >= G * G * 0.2).sort((a, b) => b[0] - a[0]);
        if (big.length) roofY = big[0][0] / 50;
        else if (flatHits.length) roofY = median(flatHits.map((h) => h.y));
        const spots = flatHits.filter((h) => Math.abs(h.y - roofY) < 0.025).map((h) => [+h.u.toFixed(3), +h.v.toFixed(3)]);
        // flat = a real share of the roof is level at roofY and high up (not a garden or porch).
        const flat = spots.length >= G * G * 0.3 && roofY > bb.min.y + (bb.max.y - bb.min.y) * 0.45;

        // Centre the wall box on x/z = 0, stand on y = 0.
        const xf = new THREE.Matrix4().makeTranslation(-cx, -bb.min.y, -cz);
        const names = ['', '__wall', '__glass'];
        const info = {
          wall: [wall[0] - cx, wall[1] - cx, wall[2] - cz, wall[3] - cz].map((v) => +v.toFixed(4)),
          h: +(bb.max.y - bb.min.y).toFixed(4), roofY: +(roofY - bb.min.y).toFixed(4), flat, spots,
        };
        let tris = 0;
        const counts = [];
        // The measurements go on the first mesh written (normally the body).
        let first = true;
        for (let part = 0; part < 3; part++) {
          if (!parts[part].length) { counts.push(0); continue; }
          let geo = mergeGeometries(parts[part]);
          geo.applyMatrix4(xf);
          geo = mergeVertices(geo, 1e-4); // indexed again: smaller file
          const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
          mesh.name = rec.file + names[part];
          if (first) { mesh.userData = { ...info, model: rec.file }; first = false; }
          root.add(mesh);
          const t = geo.index.count / 3; tris += t; counts.push(t);
        }
        report.push({ name: rec.file, tris, parts: counts, size: [wall[1] - wall[0], bb.max.y - bb.min.y, wall[3] - wall[2]].map((v) => +v.toFixed(2)),
          bbox: [bb.max.x - bb.min.x, bb.max.z - bb.min.z].map((v) => +v.toFixed(2)), roofY: info.roofY, flat, spots: spots.length });
      }
      const glb = await new GLTFExporter().parseAsync(root, { binary: true });
      await fetch('/glb', { method: 'POST', body: glb });

      if (wantShot) {
        const W = 1600, H = 500;
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(W, H); document.body.innerHTML = ''; document.body.appendChild(renderer.domElement);
        const scene = new THREE.Scene(); scene.background = new THREE.Color('#9fb6c9');
        scene.add(new THREE.HemisphereLight('#ffffff', '#555555', 2.0));
        const sun = new THREE.DirectionalLight('#ffffff', 2.2); sun.position.set(3, 8, 6); scene.add(sun);
        const mats = [new THREE.MeshLambertMaterial({ vertexColors: true }), new THREE.MeshLambertMaterial({ vertexColors: true, color: '#e8a060' }), new THREE.MeshLambertMaterial({ vertexColors: true, color: '#6080ff' })];
        let x = 0;
        for (const entry of pack.models) {
          const name = typeof entry === 'string' ? entry : entry.file;
          ['', '__wall', '__glass'].forEach((s, i) => {
            const src = root.getObjectByName(name + s); if (!src) return;
            const m = new THREE.Mesh(src.geometry, mats[i]); m.position.x = x; m.rotation.y = -0.35; scene.add(m);
          });
          x += 2.6;
        }
        const cam = new THREE.PerspectiveCamera(22, W / H, 0.1, 400);
        cam.position.set(x / 2 - 1.3, 2.2, x * 0.5); cam.lookAt(x / 2 - 1.3, 1.1, 0);
        renderer.render(scene, cam);
        const blob = await new Promise((r) => renderer.domElement.toBlob(r, 'image/png'));
        await fetch(`/shot/${id}.png`, { method: 'POST', body: blob });
      }
      return report;
    }, { id, pack, probe: R.probe, wantShot: !!shotDir });
    let total = 0;
    for (const r of report) { console.log(JSON.stringify(r)); total += r.tris; }
    console.log(`${id}: ${report.length} models, ${total} triangles → ${pack.out} ${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
  }
  await browser.close(); server.close();
})();
