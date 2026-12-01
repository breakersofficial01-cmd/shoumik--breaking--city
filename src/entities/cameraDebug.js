// Camera debug (2026-12-01): which static mesh is closest in front of the chase camera.
// Only with ?debug=1&camdebug=1 (it raycasts every frame, so it is NOT for normal play).
//
// Each frame 9 short rays go from the lens through the screen (3 x 3) against the city chunk
// meshes near the camera. The debug panel shows the closest hit (chunk / mesh kind, metres) and
// how many frames had a prop closer than data/graphics.json → nearFade.hidden — those are the
// frames that flashed black before the near fade (src/world/graphics/nearFade.js). The rays do
// not know about the near fade, so the count is "props that came that close", not "flashes seen".
// Also in the console: BC.cameraRig.stats.

import * as THREE from 'three';
import { debug, debugLine } from '../core/debug.js';

const rc = new THREE.Raycaster();
const _c = new THREE.Vector3();
const NDC = [-0.8, 0, 0.8].flatMap((x) => [-0.7, 0, 0.7].map((y) => new THREE.Vector2(x, y)));

export class CameraDebug {
  /** @returns {CameraDebug|null} only when ?debug=1&camdebug=1 */
  static create(camera, world, hidden) {
    return debug.enabled && debug.flag('camdebug') === '1' ? new CameraDebug(camera, world, hidden) : null;
  }

  constructor(camera, world, hidden) {
    this.camera = camera;
    this.world = world;
    this.hidden = hidden;
    this.stats = { frames: 0, closeFrames: 0, closest: null };
    rc.far = 2;
  }

  update() {
    const cam = this.camera.position;
    const root = this.world.chunks?.group;
    if (!root) return;
    const near = [];
    for (const chunk of root.children) {
      if (!chunk.visible) continue;
      for (const m of chunk.children) {
        if (!m.visible || !(m.isMesh || m.isInstancedMesh)) continue;
        if (!m.boundingSphere && m.isInstancedMesh) m.computeBoundingSphere();
        const s = m.isInstancedMesh ? m.boundingSphere : (m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere));
        if (s && _c.copy(s.center).applyMatrix4(m.matrixWorld).distanceTo(cam) < s.radius + 2) near.push(m);
      }
    }
    let best = null;
    for (const p of NDC) {
      rc.setFromCamera(p, this.camera);
      const h = rc.intersectObjects(near, false)[0];
      if (h && (!best || h.distance < best.distance)) best = h;
    }
    this.stats.frames++;
    const prop = !!best?.object.material?.userData?.bcNearFade;
    this.stats.closest = best ? { mesh: `${best.object.parent?.name || ''}/${prop ? 'prop' : best.object.type}`, metres: +best.distance.toFixed(2) } : null;
    if (best && prop && best.distance < this.hidden) this.stats.closeFrames++;
    const c = this.stats.closest;
    debugLine('camera', `cam: closest ${c ? `${c.mesh} ${c.metres} m` : '—'} · prop frames hidden ${this.stats.closeFrames}/${this.stats.frames}`);
  }
}
