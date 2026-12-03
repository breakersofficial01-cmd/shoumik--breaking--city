// Two-bone arm IK for the rigged (Mixamo) Shoumik (2026-12-03): after the animation mixer has
// posed him, pull each hand onto a world point — the handlebar grips of a rickshaw / bicycle /
// motorbike he drives (data/vehicles.json → types.<id>.grips, set by features/vehicles/boarding.js).
// The 'drive' clip is made for a car's steering wheel, so without this his hands floated above
// the handlebar.
//
//   const ik = new ArmIk(rig);           // finds mixamorig*Arm / *ForeArm / *Hand bones
//   ik.apply(grips, palm);               // grips = { l:{x,y,z}, r:{x,y,z} } world, after mixer.update
//
// Analytic two-bone solve (law of cosines), keeping the elbow in the plane the clip put it in.
// When a grip is out of reach (rickshaw bars are low and far), the spine leans forward a little
// at a time (up to maxLean) and the arms are solved again.

import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
const _ab = new THREE.Vector3(), _ac = new THREE.Vector3(), _at = new THREE.Vector3(), _cb = new THREE.Vector3(), _ba = new THREE.Vector3();
const _axis0 = new THREE.Vector3(), _axis1 = new THREE.Vector3(), _ax = new THREE.Vector3();
const _q = new THREE.Quaternion(), _gq = new THREE.Quaternion(), _r = new THREE.Quaternion();
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);

/** Rotate `bone` by a world-space rotation of `angle` around world `axis` (keeps its parent). */
function rotateWorld(bone, axis, angle) {
  if (Math.abs(angle) < 1e-5) return;
  bone.getWorldQuaternion(_gq);
  _ax.copy(axis).applyQuaternion(_q.copy(_gq).invert()).normalize(); // axis in the bone's own frame
  bone.quaternion.multiply(_r.setFromAxisAngle(_ax, angle));
  bone.updateMatrixWorld(true);
}

export class ArmIk {
  constructor(rig) {
    const find = (re) => { let f = null; rig.traverse((o) => { if (!f && o.isBone && re.test(o.name)) f = o; }); return f; };
    this.arms = {
      l: [find(/LeftArm$/), find(/LeftForeArm$/), find(/LeftHand$/)],
      r: [find(/RightArm$/), find(/RightForeArm$/), find(/RightHand$/)],
    };
    this.spine = find(/Spine1$/) || find(/Spine$/);
    this.ok = Object.values(this.arms).every((c) => c.every(Boolean));
  }

  /**
   * @param {{l:{x,y,z}, r:{x,y,z}}} grips  world points (metres)
   * @param {number} palm  metres from the wrist to the middle of the palm (the target is moved
   *                       back along the arm by this much, so the PALM, not the wrist, holds the bar)
   * @param {number} maxLean  radians the upper body may lean forward (the car 'drive' clip sits upright)
   * @param {number} step     lean added per try
   */
  apply(grips, palm = 0.07, maxLean = 1.1, step = 0.1) {
    if (!this.ok || !grips) return;
    for (let lean = 0; ; lean += step) {
      const miss = this.solveArms(grips, palm);
      if (miss < 0.02 || !this.spine || lean >= maxLean) return;
      // Lean the upper body towards the grips: axis = up × (shoulders → grips, flat).
      const [La] = this.arms.l, [Ra] = this.arms.r;
      La.getWorldPosition(_a); Ra.getWorldPosition(_b);
      _c.set((grips.l.x + grips.r.x) / 2 - (_a.x + _b.x) / 2, 0, (grips.l.z + grips.r.z) / 2 - (_a.z + _b.z) / 2);
      if (_c.lengthSq() < 1e-6) return;
      _axis0.crossVectors(UP, _c.normalize()).normalize();
      rotateWorld(this.spine, _axis0, step);
    }
  }

  /** One pass of the two-bone solve for both arms. @returns the larger wrist miss (metres). */
  solveArms(grips, palm) {
    let worst = 0;
    for (const side of ['l', 'r']) {
      const [A, B, C] = this.arms[side];
      const g = grips[side];
      A.getWorldPosition(_a); B.getWorldPosition(_b); C.getWorldPosition(_c);
      _t.set(g.x, g.y, g.z);
      _at.subVectors(_t, _a);
      const lt = _at.length();
      if (lt > palm + 0.05) _t.addScaledVector(_at.normalize(), -palm); // wrist target
      const lab = _a.distanceTo(_b), lcb = _b.distanceTo(_c);
      const lat = Math.min(Math.max(_a.distanceTo(_t), 0.01), (lab + lcb) * 0.999);

      _ab.subVectors(_b, _a).normalize();
      _ac.subVectors(_c, _a).normalize();
      _ba.subVectors(_a, _b).normalize();
      _cb.subVectors(_c, _b).normalize();
      _at.subVectors(_t, _a).normalize();
      const ac_ab0 = Math.acos(clamp1(_ac.dot(_ab)));
      const ba_bc0 = Math.acos(clamp1(_ba.dot(_cb)));
      const ac_ab1 = Math.acos(clamp1((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat)));
      const ba_bc1 = Math.acos(clamp1((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb)));

      // Bend plane: the one the clip already has (elbow out / down); straight arm → bend downward.
      _axis0.crossVectors(_ac, _ab);
      if (_axis0.lengthSq() < 1e-6) _axis0.crossVectors(_ac, DOWN);
      _axis0.normalize();

      rotateWorld(A, _axis0, ac_ab1 - ac_ab0);   // open / close the shoulder angle
      rotateWorld(B, _axis0, ba_bc1 - ba_bc0);   // bend the elbow: shoulder→wrist is now the right length
      // Then swing the whole arm about the shoulder so the wrist points at the target.
      C.getWorldPosition(_c);
      _ac.subVectors(_c, _a).normalize();
      _axis1.crossVectors(_ac, _at);
      if (_axis1.lengthSq() > 1e-8) rotateWorld(A, _axis1.normalize(), Math.acos(clamp1(_ac.dot(_at))));
      C.getWorldPosition(_c);
      worst = Math.max(worst, _c.distanceTo(_t));
    }
    return worst;
  }
}
