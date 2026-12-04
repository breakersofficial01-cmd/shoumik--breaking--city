// The owner's tank turret (2026-12-04), shared by the army tanks and Shoumik's villa tank (arsenal). data/vehicles.json → types.tank.model.turret =
// { asset, ringZ }: the turret + gun of the owner's Drive tank, packed by tools/car-kit (recipe
// 'tank-turret') in the SAME file units and origin as the hull (recipe 'tank'). The fleet fits the
// hull to the type's size (realModels.js → orient: centred on the hull's box, floor at 0, scaled
// kx / ky / kz); here the turret gets exactly the same fit, with its pivot moved to the turret
// ring (ringZ = file units along the hull from the hull's centre), so it turns like the
// code-built turret did. Returns null when the model is not there (the code-built one is used).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cache = new Map(); // turret template -> built parts (shared by every tank)

/** Plain float copy of an attribute (meshopt files store positions / normals / uvs as
 *  normalised integers: moving them in place would clamp them to -1…1). */
function floats(a) {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
  return new THREE.BufferAttribute(out, a.itemSize);
}

/** Merged geometry of every mesh in a template (world transforms applied). */
function merged(template, withUv) {
  template.updateMatrixWorld(true);
  const list = [];
  let map = null;
  template.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const c = new THREE.BufferGeometry();
    c.setAttribute('position', floats(g.attributes.position));
    if (withUv) {
      const n = g.attributes.position.count;
      c.setAttribute('normal', floats(g.attributes.normal));
      c.setAttribute('uv', g.attributes.uv ? floats(g.attributes.uv) : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      c.setAttribute('color', g.attributes.color ? floats(g.attributes.color) : new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      map ||= o.material.map || null;
    }
    c.applyMatrix4(o.matrixWorld);
    list.push(c);
  });
  return list.length ? { geometry: mergeGeometries(list, false), map } : null;
}

/**
 * @param {Map} real  fleet.lib.real (type id → templates; 'tank#turret' → turret templates)
 * @param {object} T  data/vehicles.json → types.tank
 * @returns {{ geometry, material, ringZ, muzzle: {z, y}, height } | null}  vehicle-space metres
 */
export function realTurret(real, T) {
  const hull = real?.get('tank')?.[0];
  const turret = real?.get('tank#turret')?.[0];
  const R = T.model?.turret;
  if (!hull || !turret || !R) return null;
  if (cache.has(turret)) return cache.get(turret);
  // the hull's fit, exactly like realModels.js → orient()
  const h = merged(hull, false);
  h.geometry.computeBoundingBox();
  const box = h.geometry.boundingBox, size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  h.geometry.dispose();
  const kx = T.size[1] / size.x, kz = T.size[0] / size.z, ky = (kx + kz) / 2;
  const t = merged(turret, true);
  const ring = R.ringZ || 0;
  t.geometry.translate(-c.x, -box.min.y, -c.z - ring);
  t.geometry.scale(kx, ky, kz);
  t.geometry.normalizeNormals();
  t.geometry.computeBoundingBox();
  // muzzle = the front tip of the gun; its height = the middle of the gun's last half metre
  const p = t.geometry.attributes.position, tip = t.geometry.boundingBox.max.z;
  let ys = 0, n = 0;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > tip - 0.5) { ys += p.getY(i); n++; }
  const out = {
    geometry: t.geometry,
    material: new THREE.MeshLambertMaterial({ map: t.map, vertexColors: true }),
    ringZ: ring * kz,
    muzzle: { z: tip, y: n ? ys / n : t.geometry.boundingBox.max.y * 0.7 },
  };
  cache.set(turret, out);
  return out;
}
