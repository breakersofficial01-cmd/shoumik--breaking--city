// Doors of enterable buildings (Roadmap 2 S11): where they stand and how they look outside.
//
//   findWall(world, x, z, max)  → { x, z, nx, nz } the nearest building wall along the 4 axes from a
//                                 spot (a shop ring, a landmark marker, a junction corner), with the
//                                 OUTWARD normal (towards the street). null = no wall that close.
//   cornerSpot(world, col, row, corner) → a sidewalk point at a junction corner (like the shop rings)
//   makeDoorMarker(game, door, cfg)  → a glowing door frame on the wall + a pulsing light panel +
//                                 a floating name sign (icon + name, Bangla font after fonts.ready).
// Numbers: data/interiors.json → door.

import * as THREE from 'three';
import { COLLIDE } from '../../world/collision.js';
import { markGlow } from '../../world/graphics/glow.js';
import { fontStack, fontsReady } from '../../ui/fonts.js';
import { pickName, getLanguage } from '../../ui/i18n.js';

const AXES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CORNERS = { NE: [1, -1], NW: [-1, -1], SE: [1, 1], SW: [-1, 1] };

/** The nearest building wall (camera-blocking collider = a real building, not a bench). */
export function findWall(world, x, z, max) {
  let best = null;
  for (const [dx, dz] of AXES) {
    const d = world.collision.raycast(x, z, dx, dz, max, COLLIDE.CAMERA);
    if (d < max - 0.01 && d > 0.3 && (!best || d < best.d)) best = { d, dx, dz };
  }
  if (!best) return null;
  return { x: x + best.dx * (best.d - 0.02), z: z + best.dz * (best.d - 0.02), nx: -best.dx, nz: -best.dz };
}

/** A sidewalk point at a junction corner (preferred corner first), like the shop rings. */
export function cornerSpot(world, col, row, corner) {
  const L = world.layout;
  const c = L.crossingCentre(col, row);
  const off = L.W / 2 + 2.2;
  for (const k of [corner, ...Object.keys(CORNERS).filter((n) => n !== corner)]) {
    const [sx, sz] = CORNERS[k] || CORNERS.NE;
    const x = c.x + sx * off, z = c.z + sz * off;
    if (!world.collision.isBlocked(x, z, 0.5)) return { x, z, sx, sz };
  }
  return { x: c.x, z: c.z, sx: 1, sz: 1 };
}

function makeLabel(door, color, cfg) {
  const px = cfg.labelPixels;
  const canvas = document.createElement('canvas');
  canvas.width = px * 2;
  canvas.height = px / 2;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const c = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height, lw = h * 0.07;
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(20, 12, 40, 0.85)';
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.beginPath();
    c.roundRect(lw, lw, w - lw * 2, h - lw * 2, h * 0.3);
    c.fill();
    c.stroke();
    const text = `${door.icon} ${pickName(door.name)}`;
    let size = h * 0.42;
    c.font = `700 ${size}px ${fontStack(getLanguage())}`;
    while (c.measureText(text).width > w * 0.88 && size > 10) { size -= 2; c.font = `700 ${size}px ${fontStack(getLanguage())}`; }
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h * 0.54);
    tex.needsUpdate = true;
  };
  fontsReady().then(draw);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: true }));
  sprite.scale.set(cfg.labelWidth, cfg.labelWidth / 4, 1);
  sprite.userData.noCastShadow = true;
  return { sprite, draw };
}

/**
 * The outside of a door: frame + glowing panel + name sign, standing on the wall facing the street.
 * @param {object} door  runtime door { x, z, nx, nz, icon, name, color, y }
 * @param {object} cfg   data/interiors.json → door
 */
export function makeDoorMarker(game, door, cfg) {
  const group = new THREE.Group();
  group.name = `door-${door.id}`;
  const color = new THREE.Color(door.color);
  const frameMat = markGlow(new THREE.MeshBasicMaterial({ color: cfg.frameColor }), 'marker');
  const W = cfg.width, H = cfg.height, t = 0.12;
  const post = new THREE.BoxGeometry(t, H, t);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(post, frameMat);
    m.position.set(s * (W / 2 + t / 2), H / 2, 0.06);
    group.add(m);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(W + 2 * t, t, t), frameMat);
  top.position.set(0, H + t / 2, 0.06);
  group.add(top);
  // The door itself: a coloured glowing panel (pulses) + a little awning above it.
  const panelMat = markGlow(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }), 'marker');
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(W, H), panelMat);
  panel.position.set(0, H / 2, 0.04);
  group.add(panel);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 0.08, 0.9), new THREE.MeshLambertMaterial({ color }));
  awning.position.set(0, H + 0.3, 0.45);
  awning.rotation.x = 0.18;
  group.add(awning);
  // A glowing arrow on the ground pointing at the door.
  const arrowShape = new THREE.Shape([new THREE.Vector2(-0.35, 0), new THREE.Vector2(0.35, 0), new THREE.Vector2(0, -0.45)]);
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), markGlow(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), 'marker'));
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.set(0, 0.06, 1.3);
  group.add(arrow);
  const label = makeLabel(door, door.color, cfg);
  label.sprite.position.set(0, cfg.labelHeight, 0.5);
  group.add(label.sprite);
  group.traverse((o) => { o.userData.noCastShadow = true; });
  group.position.set(door.x, door.y, door.z);
  group.rotation.y = Math.atan2(door.nx, door.nz); // local +z = out to the street
  game.scene.add(group);
  return {
    group, panel, arrow, redraw: label.draw,
    update(time) {
      panelMat.opacity = 0.4 + 0.25 * (0.5 + 0.5 * Math.sin(time * 3));
      arrow.position.y = 0.06 + 0.04 * Math.sin(time * 4);
    },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    },
  };
}
