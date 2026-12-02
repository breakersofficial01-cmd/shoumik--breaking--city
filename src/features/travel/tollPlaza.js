// Roadmap 3 C2: a code-built toll plaza across a highway (data/travel.json → tollPlaza).
// Two booths on the shoulders (with colliders), a canopy over the road with a glowing sign,
// and barrier arms. Cars stop under it to drive to another city (src/features/travel/index.js).
//
//   const plaza = await buildTollPlaza(game, pose, cfg, roadWidth, labels)   pose = {x, y, z, heading}
//   plaza.group, plaza.dispose()

import * as THREE from 'three';
import { COLLIDE } from '../../world/collision.js';
import { markGlow } from '../../world/graphics/glow.js';
import { fontStack, fontsReady } from '../../ui/fonts.js';

/** Sign texture: Bangla line on top, English below (fonts must be ready, CLAUDE.md rule 7). */
async function signTexture(labels, cfg) {
  await fontsReady();
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = cfg.signColor;
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = cfg.stripeColor;
  x.fillRect(0, c.height - 10, c.width, 10);
  x.fillStyle = '#ffffff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `700 54px ${fontStack('bn')}`;
  x.fillText(labels.bn, c.width / 2, 46);
  x.font = `700 28px ${fontStack('en')}`;
  x.fillText(labels.en.toUpperCase(), c.width / 2, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export async function buildTollPlaza(game, pose, cfg, roadWidth, labels) {
  const group = new THREE.Group();
  group.name = 'toll-plaza';
  group.position.set(pose.x, pose.y, pose.z);
  group.rotation.y = pose.heading;              // local +z = the pose's forward
  const mats = [];
  const mat = (color, glow = false) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
    if (glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = 1.2; markGlow(m); }
    mats.push(m);
    return m;
  };
  const geos = [];
  const box = (w, h, d, m, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    geos.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  const [bw, bh, bd] = cfg.boothSize;
  const half = roadWidth / 2;
  const boothX = half + bw / 2 + 0.4;
  const booth = mat(cfg.boothColor), stripe = mat(cfg.stripeColor), canopy = mat(cfg.canopyColor);
  const lights = mat(cfg.lights, true), barrier = mat(cfg.barrierColor);
  for (const sx of [-1, 1]) {
    box(bw, bh, bd, booth, sx * boothX, bh / 2, 0);
    box(bw + 0.1, 0.35, bd + 0.1, stripe, sx * boothX, bh * 0.62, 0);
    // Canopy pillar + barrier arm (raised, so traffic flows).
    box(0.5, cfg.canopyHeight, 0.5, booth, sx * (boothX + bw / 2 + 0.3), cfg.canopyHeight / 2, 0);
    const arm = box(half - 0.4, 0.14, 0.14, barrier, 0, 0, 0);
    arm.geometry.translate((half - 0.4) / 2, 0, 0);
    arm.position.set(sx * (half + 0.2), 1.1, sx * 1.6);
    arm.rotation.z = sx > 0 ? Math.PI - 1.2 : 1.2;   // lifted up, pointing over the road
  }
  const span = 2 * (boothX + bw / 2 + 0.6);
  box(span, 0.6, cfg.canopyDepth, canopy, 0, cfg.canopyHeight, 0);
  box(span, 0.12, 0.3, lights, 0, cfg.canopyHeight - 0.36, cfg.canopyDepth / 2 - 0.2);
  box(span, 0.12, 0.3, lights, 0, cfg.canopyHeight - 0.36, -cfg.canopyDepth / 2 + 0.2);

  // The sign faces both ways (cars come from the city and leave towards it).
  const tex = await signTexture(labels, cfg);
  const signMat = new THREE.MeshBasicMaterial({ map: tex });
  mats.push(signMat);
  const signGeo = new THREE.PlaneGeometry(8, 2);
  geos.push(signGeo);
  for (const [z, ry] of [[cfg.canopyDepth / 2 + 0.02, 0], [-cfg.canopyDepth / 2 - 0.02, Math.PI]]) {
    const s = new THREE.Mesh(signGeo, signMat);
    s.position.set(0, cfg.canopyHeight + 1.35, z);
    s.rotation.y = ry;
    group.add(s);
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  game.scene.add(group);

  // Colliders for the booths (axis-aligned boxes around each booth).
  const ids = [];
  const s = Math.sin(pose.heading), c = Math.cos(pose.heading);
  for (const sx of [-1, 1]) {
    const lx = sx * boothX;
    const wx = pose.x + c * lx, wz = pose.z - s * lx;
    const r = Math.max(bw, bd) / 2;
    ids.push(game.world.collision.add(wx - r, wz - r, wx + r, wz + r, COLLIDE.SOLID));
  }

  return {
    group,
    dispose() {
      game.scene.remove(group);
      for (const id of ids) game.world.collision.setFlags(id, 0);
      for (const g of geos) g.dispose();
      for (const m of mats) { m.map?.dispose(); m.dispose(); }
    },
  };
}
