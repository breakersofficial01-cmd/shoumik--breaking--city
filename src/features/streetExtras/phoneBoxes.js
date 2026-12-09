// Roadmap 3 C6 — red telephone boxes on the sidewalks (part of the streetExtras feature; White
// Mountain City turns them on in data/cities/city3/streetExtras.json → phoneBoxes).
//   phoneBoxes { count, seed, along [min, max] metres from a corner, minGap, size [w, h], colours, text }
// Spots are picked by seed: a random junction, corner and sidewalk side, `along` metres from the
// corner; spots that are blocked (trees, lamps, shops) or too close to another box are skipped.
// Scenery: a red box with glass panes and a crown roof, a lit sign strip near the top
// ("TELEPHONE" by default, no company name or crest). Solid to walk and drive into.
// All boxes = one merged mesh + one glow mesh + one instanced sign (3 draw calls).

import * as THREE from 'three';
import { Rng } from '../../core/rng.js';
import { GeoBuilder, hexToLinear, shade } from '../../world/geoBuilder.js';
import { markGlow } from '../../world/graphics/glow.js';
import { KIND } from '../../world/layout.js';
import { log } from '../../core/debug.js';

/** The sign strip text on a small canvas. */
function stripTexture(P) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 40;
  const g = c.getContext('2d');
  g.fillStyle = P.stripColor; g.fillRect(0, 0, 256, 40);
  g.fillStyle = P.textColor; g.font = '700 26px Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(P.text, 128, 22);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Seeded spots on the sidewalks. @returns {Array<{x,z,y}>} */
export function placePhoneBoxes(world, P) {
  const L = world.layout;
  const rng = new Rng(P.seed);
  const out = [];
  const off = L.W / 2 + 2.2; // the sidewalk line next to a junction (like shops/markers.js)
  let tries = 0;
  while (out.length < P.count && tries++ < P.count * 60) {
    const c = rng.int(L.col0, L.col1), r = rng.int(L.row0, L.row1); // junctions (inclusive)
    const sx = rng.chance(0.5) ? 1 : -1, sz = rng.chance(0.5) ? 1 : -1;
    const alongX = rng.chance(0.5);
    const a = rng.range(P.along[0], P.along[1]);
    const ctr = L.crossingCentre(c, r);
    const x = ctr.x + sx * (off + (alongX ? a : 0)), z = ctr.z + sz * (off + (alongX ? 0 : a));
    const piece = L.pieceAt(x, z);
    if (!piece || piece.kind !== KIND.BLOCK) continue;
    if (world.collision.isBlocked(x, z, 1.3)) continue;
    if (out.some((b) => Math.hypot(b.x - x, b.z - z) < P.minGap)) continue;
    out.push({ x, z, y: world.heightAt(x, z) });
  }
  return out;
}

/** Meshes + colliders for all the boxes. Adds to `group`. */
export function buildPhoneBoxes(world, group, boxes, P) {
  if (!boxes.length) return;
  const body = new GeoBuilder(), glow = new GeoBuilder();
  const red = hexToLinear(P.color), dark = shade(red, 0.7), glass = hexToLinear(P.glassColor), lamp = hexToLinear(P.lampColor);
  const [W, H] = P.size, h = W / 2;
  const box = (gb, b, x0, y0, z0, x1, y1, z1, c) => gb.box(b.x + x0, b.y + y0, b.z + z0, b.x + x1, b.y + y1, b.z + z1, shade(c, 0.85), c, 0, 'nsewt');
  for (const b of boxes) {
    box(body, b, -h, 0, -h, h, 0.15, h, dark);                                     // plinth
    box(body, b, -h + 0.04, 0.15, -h + 0.04, h - 0.04, H - 0.45, h - 0.04, red);  // the box
    // Glass panes on all four sides (slightly proud), crossed by red glazing bars.
    for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const px = nx * (h - 0.02), pz = nz * (h - 0.02);
      const sx = nz ? h - 0.16 : 0.03, sz = nx ? h - 0.16 : 0.03;
      box(body, b, px - sx, 0.55, pz - sz, px + sx, H - 0.75, pz + sz, glass);
      for (let i = 1; i < 4; i++) {
        const y = 0.55 + ((H - 1.3) * i) / 4;
        box(body, b, px - sx - 0.01, y - 0.025, pz - sz - 0.01, px + sx + 0.01, y + 0.025, pz + sz + 0.01, red);
      }
      const bx = nz ? 0.025 : sx + 0.01, bz = nx ? 0.025 : sz + 0.01;
      box(body, b, px - bx, 0.55, pz - bz, px + bx, H - 0.75, pz + bz, red);       // the upright bar
    }
    // Crown roof: two steps and a small cap; a lamp on top.
    box(body, b, -h - 0.04, H - 0.45, -h - 0.04, h + 0.04, H - 0.2, h + 0.04, red);
    box(body, b, -h + 0.08, H - 0.2, -h + 0.08, h - 0.08, H - 0.05, h - 0.08, red);
    body.prism(b.x, b.z, b.y + H - 0.05, b.y + H + 0.08, h * 0.6, h * 0.25, 4, red, red, true);
    glow.prism(b.x, b.z, b.y + H + 0.08, b.y + H + 0.2, 0.08, 0.08, 6, lamp, lamp, true);
    world.collision.add(b.x - h - 0.05, b.z - h - 0.05, b.x + h + 0.05, b.z + h + 0.05);
  }
  group.add(new THREE.Mesh(body.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })));
  group.add(new THREE.Mesh(glow.build(), markGlow(new THREE.MeshBasicMaterial({ vertexColors: true }), 'glow')));
  // Lit sign strips: one instanced plane, four per box (one on each side, under the roof).
  const geo = new THREE.PlaneGeometry(W - 0.12, 0.2);
  const mat = markGlow(new THREE.MeshBasicMaterial({ map: stripTexture(P) }), 'sign');
  const strips = new THREE.InstancedMesh(geo, mat, boxes.length * 4);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  let n = 0;
  for (const b of boxes) {
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      q.setFromEuler(e.set(0, a, 0));
      m.compose(at.set(b.x + Math.sin(a) * (h + 0.05), b.y + H - 0.33, b.z + Math.cos(a) * (h + 0.05)), q, one);
      strips.setMatrixAt(n++, m);
    }
  }
  strips.userData.noCastShadow = true;
  group.add(strips);
  log.info(`streetExtras: ${boxes.length} phone boxes`);
}
