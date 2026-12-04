// Real animal models (2026-12-04): the owner's animal packs (assets/animals/animals.glb, packed by
// tools/nature-kit/build.mjs: 1 unit tall, feet on y = 0, facing +z). They are static scans with
// no skeleton, so they move with a "procedural rig" in the vertex shader instead of bones:
//   quad   – four legs: the part below legTop swings about the hips, diagonal pairs together
//   biped  – two legs (rooster, ostrich, penguin, birds on the ground): left / right in turn
//   swim   – the whale: the tail half beats up and down
//   + every kind: the head (in front of the neck, above the legs) pitches down to graze / peck
//     and turns to look around; lying down folds the legs; birds' outer sides flap in flight.
// Each kind is ONE InstancedMesh (one draw call); per-animal pose numbers go in two instanced
// attributes: aPose = (legPhase, legAmp, lie, flap), aHead = (headPitch, headYaw).
// Numbers per kind: data/animals.json → kinds.<kind>.rig (legTop, swing, neck...).

import * as THREE from 'three';
import { addNearFade } from '../../world/graphics/nearFade.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const TYPES = { quad: 0, biped: 1, swim: 2 };

/** Patch a Lambert material with the rig (uniforms are per kind: one material per kind). */
function rigMaterial(src, R) {
  const m = new THREE.MeshLambertMaterial({ map: src.map || null, color: src.color ? src.color.clone() : 0xffffff });
  const uniforms = {
    rigType: { value: TYPES[R.type] ?? 0 },
    rigLegTop: { value: R.legTop },
    rigSwing: { value: R.swing },
    rigBox: { value: new THREE.Vector3(R.halfW, R.halfL, R.wingX) },          // half width, half length, wing start
    rigNeck: { value: new THREE.Vector3(R.neck[0], R.neck[1], R.neckFall) }, // pivot height, pivot z, blend length
    rigLegZ: { value: R.legZ },                                              // legs only within this share of the half length
  };
  m.userData.rig = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aPose;
attribute vec2 aHead;
uniform float rigType;
uniform float rigLegTop;
uniform float rigSwing;
uniform vec3 rigBox;
uniform vec3 rigNeck;
uniform float rigLegZ;
vec2 rigRot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 p = transformed;
  float phase = aPose.x, amp = aPose.y, lie = aPose.z, flap = aPose.w;
  // Hard left/right (and front/back) labels: each leg moves as one piece. Triangles that join two
  // legs were removed when the model was loaded (pruneLegWebs), so nothing tears.
  float side = p.x >= 0.0 ? 1.0 : -1.0;
  // Tails and snouts hanging low (beyond legZ of the half length) are not legs.
  float legMask = 1.0 - smoothstep(rigLegZ - 0.04, rigLegZ + 0.04, abs(p.z) / max(rigBox.y, 0.001));
  if (rigType < 1.5) {
    float below = clamp((rigLegTop - p.y) / max(rigLegTop, 0.001), 0.0, 1.0); // 0 at the hip, 1 at the foot
    float pair;
    if (rigType < 0.5) {
      float front = p.z >= 0.0 ? 1.0 : -1.0;
      pair = side * front;                       // diagonal pairs swing together (trot)
    } else {
      pair = side;                               // two legs in turn
    }
    float w = pair * 0.5 + 0.5;
    float sw = mix(sin(phase + 3.14159), sin(phase), w) * amp * rigSwing;
    float reach = max(rigLegTop - p.y, 0.0) * legMask; // distance below the hip
    transformed.z += sw * reach;
    transformed.y += mix(max(0.0, cos(phase + 3.14159)), max(0.0, cos(phase)), w) * amp * 0.25 * reach * below;
    // Head: in front of the neck pivot and above the legs. Graze (pitch down) and look (yaw).
    float hw = smoothstep(rigNeck.y, rigNeck.y + rigNeck.z, p.z) * smoothstep(rigLegTop * 0.8, rigLegTop * 1.1, p.y);
    if (hw > 0.0) {
      vec2 yz = rigRot(vec2(transformed.y - rigNeck.x, transformed.z - rigNeck.y), aHead.x * hw); // + = head down
      transformed.y = rigNeck.x + yz.x;
      transformed.z = rigNeck.y + yz.y;
      vec2 zx = rigRot(vec2(transformed.z - rigNeck.y, transformed.x), aHead.y * hw);
      transformed.z = rigNeck.y + zx.x;
      transformed.x = zx.y;
    }
    // Lying down: hips sink to 30 % of their height, feet stay on the ground.
    transformed.y -= lie * 0.7 * min(p.y, rigLegTop);
    // Flight: the outer sides (folded wings) beat up and down.
    float wing = smoothstep(rigBox.z, 1.0, abs(p.x) / max(rigBox.x, 0.001)) * step(rigLegTop, p.y);
    transformed.y += flap * wing * (abs(p.x) - rigBox.z * rigBox.x) * 1.6;
  } else {
    // Swimming: the back half (tail, -z) beats up and down, stronger towards the fluke.
    float tail = smoothstep(0.0, -rigBox.y, p.z);
    transformed.y += sin(phase) * amp * rigSwing * tail * tail * rigBox.y;
  }
}`);
  };
  m.customProgramCacheKey = () => 'bc-animal-rig';
  addNearFade(m);
  return m;
}

/** The rig numbers of one kind: data/animals.json → kinds.<kind>.rig + the model's bounding box. */
export function rigOf(kindCfg, geo) {
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  const R = { type: 'quad', legTop: 0.45, swing: 0.8, ...(kindCfg.rig || {}) };
  R.halfW = Math.max(-b.min.x, b.max.x);
  R.halfL = Math.max(-b.min.z, b.max.z);
  R.wingX = R.wingX ?? 0.55;
  R.legZ = R.legZ ?? (R.type === 'quad' ? 0.85 : 0.6);
  // Neck pivot: [height, z] in model units (1 = the animal's height); default = on the chest.
  R.neck = R.neck || [R.legTop + (1 - R.legTop) * 0.35, R.halfL * 0.4];
  R.neckFall = R.neckFall ?? R.halfL * 0.25;
  return R;
}

/**
 * The scans join neighbouring legs with thin, hidden skins near the ground; once the legs swing
 * apart those stretch into big sheets. Drop every triangle in the leg zone whose corners belong
 * to different legs (same left/right + front/back weights as the shader).
 */
function pruneLegWebs(geo, R) {
  if (R.type === 'swim') return geo;
  const pos = geo.attributes.position;
  // Which leg a vertex moves with (same hard labels as the shader); null = body, tail, snout.
  const leg = (i) => {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (y > R.legTop * 0.92 || Math.abs(z) / R.halfL > R.legZ) return null;
    return (x >= 0 ? 1 : 0) + (R.type === 'quad' && z >= 0 ? 2 : 0);
  };
  const index = geo.index ? geo.index.array : [...Array(pos.count).keys()];
  const keep = [];
  let dropped = 0;
  for (let t = 0; t < index.length; t += 3) {
    const legs = new Set([leg(index[t]), leg(index[t + 1]), leg(index[t + 2])].filter((v) => v !== null));
    if (legs.size > 1) { dropped++; continue; }
    keep.push(index[t], index[t + 1], index[t + 2]);
  }
  geo.setIndex(keep);
  geo.userData.legWebs = dropped;
  return geo;
}

export class RigRenderer {
  /**
   * @param {THREE.Object3D} parent
   * @param {Record<string, number>} capacity  most animals of each kind at once
   * @param {Map<string, THREE.Mesh>} models   kind -> the mesh from animals.glb (geometry baked, 1 unit tall)
   * @param {object} kinds  data/animals.json → kinds
   */
  constructor(parent, capacity, models, kinds) {
    this.group = new THREE.Group();
    this.group.name = 'animals';
    parent.add(this.group);
    this.kinds = {};
    for (const [name, cap] of Object.entries(capacity)) {
      const src = models.get(name);
      if (!(cap > 0) || !src) continue;
      const geo = src.geometry.clone();
      for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
      const R = rigOf(kinds[name], geo);
      pruneLegWebs(geo, R);
      const material = rigMaterial(src.material, R);
      const pose = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage);
      const head = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aPose', pose);
      geo.setAttribute('aHead', head);
      const mesh = new THREE.InstancedMesh(geo, material, cap);
      mesh.name = `animal-${name}`;
      mesh.frustumCulled = false; // spread around the player
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, _c.set(1, 1, 1));
      mesh.count = 0;
      this.group.add(mesh);
      this.kinds[name] = { mesh, pose, head, height: kinds[name].height, rig: R };
    }
  }

  /** The brain's model description for a kind (brain.js reads graze / lieDrop / bird / swims). */
  static describe(kindCfg) {
    const r = kindCfg.rig || {};
    return { graze: r.graze || 0, lieDrop: r.lie ? 1 : 0, bird: !!kindCfg.fly, swims: kindCfg.where === 'water' || kindCfg.where === 'sea' };
  }

  /** @param {Array<object>} list  animals (index.js): x, y, z, heading, scale, pitch, roll, bob, legPhase, legAmp, lie, headPitch, headYaw, wings, flap */
  draw(list) {
    for (const k of Object.values(this.kinds)) k.n = 0;
    for (const a of list) {
      const k = this.kinds[a.kind];
      if (!k || !a.visible) continue;
      const i = k.n++;
      const s = a.scale * k.height;
      _e.set(a.pitch || 0, a.heading, a.roll || 0);
      _q.setFromEuler(_e);
      _m.compose(_v.set(a.x, a.y + (a.bob || 0), a.z), _q, _s.set(s, s, s));
      k.mesh.setMatrixAt(i, _m);
      _c.setRGB(a.color[0], a.color[1], a.color[2]);
      k.mesh.setColorAt(i, _c);
      // Birds in flight: legs tucked (lie = 1 folds them), wings beat.
      const flying = (a.wings || 0) > 0.05;
      k.pose.setXYZW(i, a.legPhase || 0, flying ? 0 : (a.legAmp || 0), flying ? 1 : (a.lie || 0), Math.sin(a.flap || 0) * 0.9 * (a.wings || 0));
      k.head.setXY(i, a.headPitch || 0, a.headYaw || 0);
    }
    for (const k of Object.values(this.kinds)) {
      k.mesh.count = k.n;
      k.mesh.visible = k.n > 0;
      if (k.n > 0) {
        k.mesh.instanceMatrix.needsUpdate = true;
        k.mesh.instanceColor.needsUpdate = true;
        k.pose.needsUpdate = true;
        k.head.needsUpdate = true;
      }
    }
  }

  dispose() {
    for (const k of Object.values(this.kinds)) {
      k.mesh.geometry.dispose();
      k.mesh.material.dispose();
      k.mesh.dispose();
    }
    this.group.removeFromParent();
  }
}
