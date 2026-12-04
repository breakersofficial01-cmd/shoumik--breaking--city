// Helipad towers (Roadmap 2 S9): where the pads, lift doors and roof decks are in the world.
// Used only by the helicopters feature. The tower building itself is a landmark
// (src/world/landmarks/heliTower.js, type 'heliTower'); this file reads the same numbers
// (data/landmarks.json → types.heliTower for the height, data/helicopters.json → towers.roof for
// the roof layout) and turns them into world positions:
//
//   tower = { id, name, site, roofY, footprint {x0,z0,x1,z1,roofY},
//             deck { x0, z0, x1, z1, y, exit: {x, z} }   walkable roof (game.player.deck)
//             pads [{ x, z, heading }]                   [0] resident, [1] his own helicopter
//             liftStreet { x, z, heading }  liftRoof { x, z, heading }   (E = up / down) }
// 2026-12-04: Shoumik Villa's roof is a helipad too (own: true — the helicopter waiting there is
// HIS army attack helicopter, residentType, so taking it is no crime). Layout: VILLA_ROOF.
// Also builds the two glowing lift-door rings per tower (one InstancedMesh-free group, tiny).

import * as THREE from 'three';
import { markGlow } from '../../world/graphics/glow.js';
import { TOWER, towerHeight } from '../../world/landmarks/heliTower.js';
import { VILLA_SHELL, VILLA_ROOF, villaRoofHeight } from '../../world/landmarks/villa.js';

/** All heliTower landmarks → tower records (empty when there are none). */
export function planTowers(world, cfg, landmarkCfg) {
  const L = world.landmarks;
  const C = landmarkCfg.types.heliTower;
  const R = cfg.towers.roof;
  if (!C) return [];
  const h = towerHeight(C);
  const out = [];
  for (const site of L.sites) {
    if (site.type === 'shoumikVilla') { out.push(villaPad(L, site, cfg)); continue; }
    if (site.type !== 'heliTower') continue;
    const W = (x, z) => L.toWorld(site, x, z);
    const box = (x0, z0, x1, z1) => {
      const a = W(x0, z0), b = W(x1, z1);
      return { x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z) };
    };
    const roofY = site.y + h;
    // Headings: the site's front (+z) is heading site.angle.
    const front = site.angle;
    const at = ([x, z], heading = front) => ({ ...W(x, z), heading });
    const street = at(R.liftStreet);
    const deck = { ...box(...R.deck), y: roofY, exit: { x: street.x, z: street.z } };
    out.push({
      id: site.id,
      name: site.place.name,
      site,
      roofY,
      footprint: { ...box(TOWER.x0, TOWER.z0, TOWER.x1, TOWER.z1), roofY },
      deck,
      pads: R.pads.map((p) => at(p, front)),
      liftStreet: at(R.liftStreet, front + Math.PI),  // facing the door
      liftRoof: at(R.liftRoof, front + Math.PI),       // facing away from the lift room
      cx: site.cx, cz: site.cz,
    });
  }
  return out;
}

/** Shoumik Villa's roof helipad, as a tower record (owner request 2026-12-04). */
function villaPad(L, site, cfg) {
  const W = (x, z) => L.toWorld(site, x, z);
  const box = (x0, z0, x1, z1) => {
    const a = W(x0, z0), b = W(x1, z1);
    return { x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z) };
  };
  const R = VILLA_ROOF, S = VILLA_SHELL;
  const roofY = site.y + villaRoofHeight();
  const front = site.angle;
  const at = ([x, z], heading = front) => ({ ...W(x, z), heading });
  const street = at(R.liftStreet, front - Math.PI / 2);   // facing the lift door (local −x)
  return {
    id: site.id,
    name: site.place.name,
    site,
    roofY,
    own: true,
    residentType: cfg.villa?.residentType || 'apache',
    footprint: { ...box(S.x0, S.z0, S.x1, S.z1), roofY },
    deck: { ...box(...R.deck), y: roofY, exit: { x: street.x, z: street.z }, solids: [box(...R.liftRoom)] },
    pads: R.pads.map((p) => at(p, front)),
    liftStreet: street,
    liftRoof: at(R.liftRoof, front),                       // facing the pads
    cx: site.cx, cz: site.cz,
  };
}

/** Glowing rings at both lift doors of every tower. */
export function buildRings(towers, color) {
  const group = new THREE.Group();
  group.name = 'helipad-lift-rings';
  const geo = new THREE.RingGeometry(0.75, 1.0, 28).rotateX(-Math.PI / 2);
  const mat = markGlow(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }), 'glow');
  for (const t of towers) {
    for (const [p, y] of [[t.liftStreet, t.site.y], [t.liftRoof, t.roofY]]) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(p.x, y + 0.08, p.z);
      m.userData.noCastShadow = true;
      group.add(m);
    }
  }
  group.userData.dispose = () => { geo.dispose(); mat.dispose(); };
  return group;
}

/** The tower whose lift door (street or roof) Shoumik stands at, or null. */
export function liftAt(towers, p, range) {
  for (const t of towers) {
    if (Math.hypot(p.x - t.liftStreet.x, p.z - t.liftStreet.z) < range && p.y < t.roofY - 5) return { tower: t, up: true };
    if (Math.hypot(p.x - t.liftRoof.x, p.z - t.liftRoof.z) < range && p.y > t.roofY - 2) return { tower: t, up: false };
  }
  return null;
}
