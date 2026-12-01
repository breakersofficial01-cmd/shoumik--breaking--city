// Name boards for the airport and Sonali Town (Roadmap 2 S10). Used only by the airport feature.
// Bangla on top, English below, painted on a canvas once the fonts are ready (CLAUDE.md rule 7).
//
//   const mesh = await nameBoard(site, name, { width, height, bg, ink, line, at: [x, y, z], facing })
//       facing = local heading in degrees the board faces (0 = south / +z, 90 = east, 180 = north)
// One-sided, with a dark backing box 0.3 m behind it (so it never reads mirrored from behind).

import * as THREE from 'three';
import { fontStack, fontsReady } from '../../ui/fonts.js';
import { markGlow } from '../../world/graphics/glow.js';

async function paint(name, o) {
  await fontsReady();
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 * (o.height / o.width));
  const g = c.getContext('2d');
  const H = c.height;
  g.fillStyle = o.bg; g.fillRect(0, 0, c.width, H);
  if (o.line) { g.strokeStyle = o.line; g.lineWidth = Math.max(4, H * 0.04); g.strokeRect(H * 0.05, H * 0.05, c.width - H * 0.1, H - H * 0.1); }
  g.fillStyle = o.ink;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (text, size, font) => {
    let s = size;
    do { g.font = `bold ${s}px ${font}`; s -= 2; } while (g.measureText(text).width > c.width * 0.92 && s > 10);
  };
  fit(name.bn, H * 0.4, fontStack('bn'));
  g.fillText(name.bn, c.width / 2, H * 0.36);
  fit(name.en.toUpperCase(), H * 0.24, fontStack('en'));
  g.fillText(name.en.toUpperCase(), c.width / 2, H * 0.76);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export async function nameBoard(site, name, o) {
  const tex = await paint(name, o);
  const geo = new THREE.PlaneGeometry(o.width, o.height);
  const mat = markGlow(new THREE.MeshBasicMaterial({ map: tex }), 'sign');
  site.own(geo, mat, tex);
  const mesh = new THREE.Mesh(geo, mat);
  const f = site.frame;
  // Backing: a thin dark box just behind the board, in the field's local frame.
  const a = ((o.facing || 0) * Math.PI) / 180, fx = Math.sin(a), fz = Math.cos(a), rx = fz, rz = -fx;
  const [bx, by, bz] = o.at, hw = o.width / 2 + 0.15, hh = o.height / 2 + 0.15;
  const c = (s, d) => [bx + rx * s - fx * d, bz + rz * s - fz * d];
  const [p0, p1] = [c(-hw, 0.05), c(hw, 0.3)];
  site.k.box(Math.min(p0[0], p1[0]), by - hh, Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), by + hh, Math.max(p0[1], p1[1]), o.back || '#1a2430', { flat: true, faces: 'nsewtb' });
  const w = f.toWorld(o.at[0], o.at[2]);
  mesh.position.set(w.x, f.y + o.at[1], w.z);
  mesh.rotation.y = f.heading(o.facing || 0);
  mesh.userData.noCastShadow = true;
  mesh.name = 'name-board';
  return site.add(mesh);
}
