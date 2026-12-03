// Reach (2026-12-03): bend a code-built person's arms so the hands hold given points — riders'
// hands on a rickshaw / bicycle / motorbike / CNG handlebar (data/vehicles.json → types.<id>.grips).
// The sit pose alone holds the hands at one fixed angle, which floated above the handlebars.
//
//   reachPose(pose, dims, { l: [x, y, z], r: [x, y, z] })
// Targets are in the person's own space: metres from the point he stands on, scale 1, facing +z,
// his LEFT = +x (the same as vehicle space [left, up, forward]). Changes the arm channels (and leans
// the spine forward when a grip is out of reach). Small numeric search on the shared skeleton, so
// it fits every body size; costs ~1 ms, so call it once (when a rider sits down) or cache it.

import * as THREE from 'three';
import { P, BONE, makeBones, computeBones } from './skeleton.js';

const HAND = new THREE.Vector3(0, -0.3, 0); // palm centre on the forearm bone (looks.js: hand box)
const _root = new THREE.Matrix4();          // identity: the person's own space
const _bones = makeBones();
const _h = new THREE.Vector3();

/** Distance from one hand to its target with the current pose. */
function miss(pose, dims, side, t) {
  computeBones(pose, dims, _root, _bones);
  _h.copy(HAND).applyMatrix4(_bones[side === 1 ? BONE.FORE_R : BONE.FORE_L]);
  return Math.hypot(_h.x - t[0], _h.y - t[1], _h.z - t[2]);
}

/** Coordinate descent on arm X (swing), Z (lift outward) and elbow for one arm. */
function solveArm(pose, dims, side, t) {
  const ch = side === 1 ? [P.ARX, P.ARZ, P.ER] : [P.ALX, P.ALZ, P.EL];
  const lo = [-2.6, -0.3, 0], hi = [0.6, 1.0, 2.4];
  pose[side === 1 ? P.ARY : P.ALY] = 0;
  let best = miss(pose, dims, side, t);
  for (let step = 0.4; step > 0.004; step *= 0.5) {
    let moved = true;
    for (let pass = 0; moved && pass < 12; pass++) {
      moved = false;
      for (let k = 0; k < 3; k++) {
        for (const d of [step, -step]) {
          const old = pose[ch[k]];
          pose[ch[k]] = Math.min(hi[k], Math.max(lo[k], old + d));
          const e = miss(pose, dims, side, t);
          if (e < best - 1e-5) { best = e; moved = true; } else pose[ch[k]] = old;
        }
      }
    }
  }
  return best;
}

/**
 * @param {Float32Array} pose  a sit pose (changed in place)
 * @param {object} dims        the person's skeleton dims
 * @param {{l:number[], r:number[]}} grips
 * @param {{maxLean?:number, tolerance?:number}} [opt]
 * @returns {number} the larger hand miss in metres (0 = both hands on their grips)
 */
export function reachPose(pose, dims, grips, opt = {}) {
  const maxLean = opt.maxLean ?? 0.6, tol = opt.tolerance ?? 0.02;
  const lean0 = pose[P.SX];
  let worst = Infinity;
  // Lean forward a bit at a time only when the arms alone cannot reach (low bicycle bars).
  for (let lean = lean0; lean <= lean0 + maxLean + 1e-6; lean += 0.1) {
    pose[P.SX] = lean;
    worst = Math.max(solveArm(pose, dims, 1, grips.r), solveArm(pose, dims, -1, grips.l));
    if (worst < tol) break;
  }
  return worst;
}

/** Grips of a vehicle type mirrored for both hands: T.grips = [x, y, z] of the LEFT hand. */
export function gripsOf(T) {
  if (!T.grips) return null;
  const [x, y, z] = T.grips;
  return { l: [x, y, z], r: [-x, y, z] };
}
