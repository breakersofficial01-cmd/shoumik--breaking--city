// Tree library (2026-12-04): reads assets/nature/trees.glb — the owner's tree packs (gravel-rally
// pack, maple, coconut palm, low-poly oak / sakura / spruce), packed by tools/nature-kit/build.mjs.
// Every kind in the file is ONE node, 1 unit tall, standing on its trunk at (0, 0, 0), made of
// one primitive per material (bark, leaves...).
//
// Here each kind becomes ONE BufferGeometry with a group per material, and the matching
// materials ride along in geometry.userData.materials (Lambert, like the rest of the city: map,
// vertex colours, alpha-cut leaves, near fade). Every InstancedMesh of trees — city streets
// (props.js), the countryside (terrain/props.js), the cantonment (army/base.js) — is made with
//   new THREE.InstancedMesh(geo, treeMaterial(geo, fallback), n)
// so one instanced mesh draws a whole kind with a draw call per material. Instance colours
// (data/world.json → props.tree.models.tints) still tint every tree a little.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addNearFade } from './graphics/nearFade.js';

const ATTRS = ['position', 'normal', 'uv', 'color'];

/** Give a part every attribute the kind uses (missing uv = 0, missing colour = white). */
function fill(geo, need) {
  const n = geo.attributes.position.count;
  if (need.uv && !geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (need.color && !geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  if (!geo.attributes.normal) geo.computeVertexNormals();
  for (const name of Object.keys(geo.attributes)) if (!ATTRS.includes(name)) geo.deleteAttribute(name);
  // Colours as RGB floats (a glTF COLOR_0 may be RGBA or normalised integers).
  const c = geo.attributes.color;
  if (c && (c.itemSize !== 3 || !(c.array instanceof Float32Array))) {
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { out[i * 3] = c.getX(i); out[i * 3 + 1] = c.getY(i); out[i * 3 + 2] = c.getZ(i); }
    geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  }
  return geo;
}

/**
 * The game's material for a pack material: Lambert with the same colour map, vertex colours
 * when the kind has them, leaves alpha-cut and two-sided. Shared between kinds (cache).
 */
function lambert(src, withColor, cache) {
  const key = `${src.uuid}:${withColor ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshLambertMaterial({
    name: `tree-${src.name}`,
    map: src.map || null,
    color: src.color ? src.color.clone() : new THREE.Color(1, 1, 1),
    vertexColors: withColor,
    alphaTest: src.alphaTest || 0,
    side: src.alphaTest > 0 || src.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (m.map) m.map.anisotropy = 4;
  addNearFade(m);
  cache.set(key, m);
  return m;
}

/**
 * @param {THREE.Object3D} lib  the loaded trees.glb scene
 * @returns {Map<string, THREE.BufferGeometry>}  kind -> geometry (groups + userData.materials)
 */
export function readTreeLibrary(lib) {
  const out = new Map();
  const cache = new Map();
  lib.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(lib.matrixWorld).invert();
  for (const kind of lib.children) {
    const parts = [];
    kind.traverse((o) => { if (o.isMesh) parts.push(o); });
    if (!parts.length) continue;
    const need = {
      uv: parts.some((p) => p.geometry.attributes.uv),
      color: parts.some((p) => p.geometry.attributes.color),
    };
    const geos = [], mats = [];
    for (const p of parts) {
      // Indexed and non-indexed parts cannot be merged together: make them all indexed.
      let g = p.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, p.matrixWorld));
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
      geos.push(fill(g, need));
      mats.push(lambert(p.material, need.color, cache));
    }
    const geo = mergeGeometries(geos, true);
    if (!geo) continue;
    geo.userData.materials = mats;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    out.set(kind.name, geo);
  }
  return out;
}

/** Materials for an InstancedMesh of a tree geometry (the plain prop material for old shapes). */
export function treeMaterial(geo, fallback) {
  return geo?.userData?.materials || fallback;
}
