// One room of an enterable building (Roadmap 2 S11), built from data/interiors.json → rooms.<id>.
//
// The room is designed in ROOM space: x across (−w/2…w/2), z from the door (0, the front wall) to
// the back wall (−d), y up from the floor. `frame` { cx, cz, y, angle } places it in the world
// (the landmark Kit does the turning: local +z = frame.angle). Rooms sit UNDER the street (the
// feature picks frame.y), so they never touch the city's collision world: their furniture is
// returned as `solids` for the player's deck (src/features/player → deck.solids).
//
// Built into: lit (walls + code-built furniture: facade material that lights itself),
// glow (neon strips, ceiling lights, the bright doorway), furniture (Kenney Furniture Kit models
// merged into ONE mesh, vertex colours) and one small mesh per canvas sign → 3-6 draw calls.
//
// Returns { group, solids, spots, deck, entry, doorIn, toWorld, toLocal, y, def, dispose() }.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit } from '../../world/landmarks/kit.js';
import { GeoBuilder } from '../../world/geoBuilder.js';
import { fontStack, fontsReady } from '../../ui/fonts.js';

const DEG = Math.PI / 180;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);
const GARMENTS = ['#ff5fa2', '#36e6ff', '#ffd35a', '#7dff9b', '#ffffff', '#3d6fb0', '#b0413e', '#20242c', '#f7931e'];

/** A vertical panel facing the local point `towards` ([x, z]). */
function face(k, ax, az, bx, bz, y0, y1, hex, towards, o = {}) {
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  k.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], hex, { inside: [2 * mx - towards[0], (y0 + y1) / 2, 2 * mz - towards[1]], glow: o.glow });
}

/** Floor (up) or ceiling (down) rectangle. */
function flat(k, x0, z0, x1, z1, y, hex, up = true, glow = false) {
  k.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], hex, { glow, inside: [(x0 + x1) / 2, up ? y - 1 : y + 1, (z0 + z1) / 2] });
}

/** Half extents of a w × d footprint turned by `rot` degrees. */
function extents(w, d, rot) {
  const c = Math.abs(Math.cos(rot * DEG)), s = Math.abs(Math.sin(rot * DEG));
  return [(w * c + d * s) / 2, (w * s + d * c) / 2];
}

/** A furniture model's geometry with its node transform baked in (compressed files keep a node scale). */
function baked(kit, name) {
  const src = kit?.getObjectByName?.(name);
  if (!src?.geometry) return null;
  if (!src.userData.baked) {
    const g = src.geometry.clone().applyMatrix4(src.matrixWorld);
    g.computeBoundingBox();
    src.userData.baked = g;
  }
  return src.userData.baked;
}

/** A canvas name board (Bangla first, English under it) drawn after the fonts are ready (rule 7). */
function makeSign(text, look, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.max(64, Math.round(512 * (h / w)));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const c = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    c.fillStyle = look.bg;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = look.accent || look.fg;
    c.lineWidth = H * 0.06;
    c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, W - c.lineWidth, H - c.lineWidth);
    c.fillStyle = look.fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const lines = [[text?.bn, 'bn', 0.36], [text?.en, 'en', 0.22]].filter((l) => l[0]);
    lines.forEach(([str, lang, k], i) => {
      let size = H * k;
      c.font = `700 ${size}px ${fontStack(lang)}`;
      while (c.measureText(str).width > W * 0.9 && size > 8) { size -= 2; c.font = `700 ${size}px ${fontStack(lang)}`; }
      c.fillText(str, W / 2, lines.length === 1 ? H / 2 : H * (i === 0 ? 0.4 : 0.76));
    });
    tex.needsUpdate = true;
  };
  fontsReady().then(draw);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  mesh.userData.noCastShadow = true;
  return mesh;
}

/**
 * @param {object} def    data/interiors.json → rooms.<id> (brand colours already filled in)
 * @param {object} frame  { cx, cz, y, angle }
 * @param {object} ctx    { cfg (interiors.json), materials { lit, glow, furniture }, kit (furniture GLB scene or null), door (runtime door) }
 */
export function buildRoom(def, frame, ctx) {
  const b = { lit: new GeoBuilder(), glow: new GeoBuilder(), sign: new GeoBuilder() };
  const k = new Kit(b, frame);
  const C = def.colors;
  const [W, D] = def.size;
  const H = def.height;
  const x0 = -W / 2, x1 = W / 2, z0 = -D, z1 = 0;
  const DW = ctx.cfg.door.width / 2, DH = Math.min(H - 0.3, ctx.cfg.door.height);
  const centre = [0, -D / 2];
  const furniture = [];
  const signs = [];

  // ---- shell: checker floor, walls (skirting, dado, wall, glowing cornice), ceiling + lights
  const tile = 2;
  for (let x = x0; x < x1 - 0.01; x += tile) {
    for (let z = z0; z < z1 - 0.01; z += tile) {
      flat(k, x, z, Math.min(x + tile, x1), Math.min(z + tile, z1), 0.01, (Math.round((x - x0) / tile) + Math.round((z - z0) / tile)) % 2 ? C.floor : C.floor2);
    }
  }
  const wall = (ax, az, bx, bz) => {
    face(k, ax, az, bx, bz, 0, 0.12, C.trim, centre);
    face(k, ax, az, bx, bz, 0.12, 1.0, C.wall2, centre);
    face(k, ax, az, bx, bz, 1.0, H, C.wall, centre);
    face(k, ax, az, bx, bz, H - 0.22, H - 0.12, C.accent, centre, { glow: true });
  };
  wall(x0, z0, x1, z0);
  wall(x0, z0, x0, z1);
  wall(x1, z0, x1, z1);
  wall(x0, z1, -DW, z1);
  wall(DW, z1, x1, z1);
  face(k, -DW, z1, DW, z1, DH, H, C.wall, centre);
  flat(k, x0, z0, x1, z1, H, C.ceiling, false);
  for (let x = x0 + W / 4; x < x1; x += W / 2) for (let z = z0 + D / 4; z < z1; z += D / 2) flat(k, x - 0.6, z - 0.6, x + 0.6, z + 0.6, H - 0.02, C.light, false, true);
  // The doorway: a bright "daylight" panel just outside + a glowing frame.
  face(k, -DW, z1 + 0.15, DW, z1 + 0.15, 0, DH, '#fff6dc', centre, { glow: true });
  k.box(-DW - 0.12, 0, z1 - 0.06, -DW, DH + 0.1, z1, C.accent, { glow: true, faces: 'nsewt' });
  k.box(DW, 0, z1 - 0.06, DW + 0.12, DH + 0.1, z1, C.accent, { glow: true, faces: 'nsewt' });
  k.box(-DW - 0.12, DH, z1 - 0.06, DW + 0.12, DH + 0.12, z1, C.accent, { glow: true, faces: 'nsewb' });

  // ---- furniture: a Kit model (merged) or its code-built fallback box
  const model = (name, x, z, rot, y, fb, solid) => {
    const geo = baked(ctx.kit, name);
    if (geo) {
      const p = k.P([x, y, z]);
      _q.setFromAxisAngle(_up, frame.angle + rot * DEG);
      _m.compose(_p.set(p[0], p[1], p[2]), _q, _s);
      furniture.push(geo.clone().applyMatrix4(_m));
      if (solid) {
        const bb = geo.boundingBox;
        const [hx, hz] = extents(bb.max.x - bb.min.x, bb.max.z - bb.min.z, rot);
        k.solid(x - hx, z - hz, x + hx, z + hz);
      }
      return;
    }
    if (!fb) return;
    const [w, h, d] = fb.size;
    const [hx, hz] = extents(w, d, rot);
    k.box(x - hx, y, z - hz, x + hx, y + Math.max(0.02, h), z + hz, fb.color, { flat: true, faces: 'nsewt' });
    if (solid) k.solid(x - hx, z - hz, x + hx, z + hz);
  };
  const piece = (P) => {
    if (P.model) return model(P.model, P.at[0], P.at[1], P.rot || 0, P.y || 0, P.fb, P.solid);
    if (P.box) {
      const [a, y0, c, bx, y1, d] = P.box;
      k.box(a, y0, c, bx, y1, d, P.color, { flat: true, glow: P.glow, top: P.top, faces: P.faces || 'nsewt' });
      if (P.solid) k.solid(a, c, bx, d);
      return;
    }
    if (P.table) { // a restaurant table with two chairs (door side + back side)
      const [x, z] = P.table;
      model('tableCloth', x, z, 0, 0, { size: [1.4, 0.75, 0.75], color: '#f6f2fa' }, true);
      model('chair', x, z + 0.65, 180, 0, { size: [0.5, 1.0, 0.5], color: C.trim }, false);
      model('chair', x, z - 0.65, 0, 0, { size: [0.5, 1.0, 0.5], color: C.trim }, false);
      return;
    }
    if (P.clothes) { // a clothes rail with colourful garments, from a to b
      const [ax, az, bx, bz] = P.clothes;
      const along = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / along, uz = (bz - az) / along;
      const t = 0.03;
      k.box(Math.min(ax, bx) - t, 1.55, Math.min(az, bz) - t, Math.max(ax, bx) + t, 1.6, Math.max(az, bz) + t, '#c9ccd2', { flat: true });
      for (const [px, pz] of [[ax, az], [bx, bz]]) k.box(px - t, 0, pz - t, px + t, 1.6, pz + t, '#c9ccd2', { flat: true });
      let i = 0;
      for (let s = 0.2; s < along - 0.15; s += 0.22, i++) {
        const cx = ax + ux * s, cz = az + uz * s;
        const [ex, ez] = Math.abs(ux) > 0.5 ? [0.035, 0.24] : [0.24, 0.035]; // thin along the rail
        k.box(cx - ex, 0.75 + (i % 3) * 0.08, cz - ez, cx + ex, 1.52, cz + ez, GARMENTS[(i * 7) % GARMENTS.length], { flat: true });
      }
      const [px, pz] = Math.abs(ux) > 0.5 ? [0, 0.3] : [0.3, 0];
      k.solid(Math.min(ax, bx) - px - 0.05, Math.min(az, bz) - pz - 0.05, Math.max(ax, bx) + px + 0.05, Math.max(az, bz) + pz + 0.05);
      return;
    }
    if (P.racks) { // gun silhouettes on the back board (no real brands)
      const [ra, rb, z, y0, y1] = P.racks;
      for (let y = y0; y <= y1; y += 0.38) {
        for (let x = ra; x < rb - 0.6; x += 0.95) {
          k.box(x, y, z, x + 0.75, y + 0.07, z + 0.04, P.color, { flat: true, faces: 'st' });
          k.box(x + 0.5, y - 0.14, z, x + 0.58, y, z + 0.04, P.color, { flat: true, faces: 's' });
          k.box(x + 0.08, y - 0.06, z, x + 0.24, y, z + 0.04, '#5a4636', { flat: true, faces: 's' });
        }
      }
      return;
    }
    if (P.bars) { // the holding cell
      const [a, c, bx, d] = P.bars;
      for (let x = a; x <= bx + 0.01; x += 0.18) k.box(x - 0.025, 0, d - 0.025, x + 0.025, H - 0.3, d + 0.025, '#3a3f48', { flat: true });
      for (let z = c; z <= d + 0.01; z += 0.18) k.box(a - 0.025, 0, z - 0.025, a + 0.025, H - 0.3, z + 0.025, '#3a3f48', { flat: true });
      k.box(a, H - 0.34, d - 0.05, bx, H - 0.26, d + 0.05, '#3a3f48', { flat: true });
      k.solid(a - 0.1, c, bx, d + 0.1);
      return;
    }
    if (P.stairs) { // a flight of steps rising from zFront (low) to zBack (high), with a side wall
      const [sa, sb, zb, zf, h, n] = P.stairs;
      const run = (zf - zb) / n;
      for (let i = 0; i < n; i++) {
        const za = zf - run * (i + 1), zz = zf - run * i;
        k.box(sa, 0, za, sb, (h * (i + 1)) / n, zz, i % 2 ? C.floor : C.floor2, { flat: true, faces: 'sewt' });
      }
      k.box(sa - 0.06, 0, zb, sa, h + 1, zf, C.trim, { flat: true });
      k.solid(sa - 0.1, zb, sb, zf - 0.6);
      return;
    }
    if (P.stripes) { // horizontal lines on a roller shutter (wall at x)
      const [x, za, zb, y0, y1, gap] = P.stripes;
      for (let y = y0; y <= y1; y += gap) k.box(x, y, za, x + 0.015, y + 0.04, zb, P.color, { flat: true, faces: 'e' });
      return;
    }
    if (P.sign) {
      const look = P.sign === 'brand' ? { bg: ctx.door.brand?.[2] || '#222222', fg: '#ffffff', accent: ctx.door.brand?.[0] } : ctx.cfg.signs[P.sign];
      if (!look) return;
      const m = makeSign(P.sign === 'brand' ? ctx.door.name : look, look, P.w, P.h);
      const p = k.P(P.at);
      m.position.set(p[0], p[1], p[2]);
      m.rotation.y = frame.angle; // the plane faces local +z (towards the door)
      signs.push(m);
    }
  };
  for (const P of def.pieces) piece(P);

  // ---- classroom desks (every chair is a 'desk' spot)
  const spots = (def.spots || []).map((s) => ({ ...s }));
  if (def.desks) {
    const Dk = def.desks;
    for (const z of Dk.zs) {
      for (const x of Dk.xs) {
        model('desk', x, z, 180, 0, { size: [1.3, 0.72, 0.7], color: '#8a6a4a' }, true);
        model('books', x - 0.3, z, 20, 0.68, { size: [0.3, 0.2, 0.2], color: C.accent }, false);
        model('deskChair', x, z + Dk.chairOffset, 0, 0, // (the Kit's desk chair faces −z already)
           { size: [0.55, 1.0, 0.55], color: C.trim }, false);
        spots.push({ kind: 'desk', at: [x, z + Dk.chairOffset + 0.5], seat: [x, z + Dk.chairOffset], face: 180, r: Dk.r });
      }
    }
  }

  // ---- meshes
  const group = new THREE.Group();
  group.name = 'interior-room';
  // shadowFlagged: the sun's shadow map never touches a room (it is under the street; the room lights itself).
  const add = (geo, mat) => { const mesh = new THREE.Mesh(geo, mat); mesh.matrixAutoUpdate = false; mesh.userData.noCastShadow = true; mesh.userData.shadowFlagged = true; group.add(mesh); };
  if (!b.lit.isEmpty) add(b.lit.build(), ctx.materials.lit);
  if (!b.glow.isEmpty) add(b.glow.build(), ctx.materials.glow);
  if (furniture.length) {
    add(mergeGeometries(furniture), ctx.materials.furniture);
    furniture.forEach((g) => g.dispose());
  }
  for (const s of signs) group.add(s);
  group.visible = false;

  // ---- room space → world
  const cs = Math.cos(frame.angle), sn = Math.sin(frame.angle);
  const toWorld = (x, z) => ({ x: frame.cx + x * cs + z * sn, z: frame.cz - x * sn + z * cs });
  const toLocal = (x, z) => { const dx = x - frame.cx, dz = z - frame.cz; return { x: dx * cs - dz * sn, z: dx * sn + dz * cs }; };
  const A = toWorld(x0, z0), B = toWorld(x1, z1);
  const deck = { x0: Math.min(A.x, B.x), z0: Math.min(A.z, B.z), x1: Math.max(A.x, B.x), z1: Math.max(A.z, B.z), y: frame.y, solids: k.colliders };
  const toSpot = (s) => {
    const p = toWorld(s.at[0], s.at[1]);
    return { ...s, x: p.x, z: p.z, heading: frame.angle + (s.face || 0) * DEG, seat: s.seat ? toWorld(s.seat[0], s.seat[1]) : null };
  };
  return {
    def, group, deck, y: frame.y, angle: frame.angle, toWorld, toLocal,
    solids: k.colliders,
    spots: spots.map(toSpot),
    camRoom: { ...deck, y0: frame.y, y1: frame.y + H },
    entry: { ...toWorld(0, -1.6), heading: frame.angle + Math.PI },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); if (o.material.map) { o.material.map.dispose(); o.material.dispose(); } });
    },
  };
}

/** Fill BRAND1/2/3 colour placeholders of a room definition with a door's brand colours. */
export function brandRoom(def, brand) {
  if (!brand) return def;
  return JSON.parse(JSON.stringify(def).replace(/"BRAND([123])"/g, (_, i) => JSON.stringify(brand[+i - 1] || brand[0])));
}
