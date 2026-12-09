// Mission rings in the world (Roadmap 4 M1): a turning glowing ring + a light beam, like the
// class entrance markers, in the mission colours of data/missions.json → settings.markers.
//   giver  = where a mission starts (gold; grey while locked)
//   target = where the running step wants him (pink; bigger while he drives)

import * as THREE from 'three';
import { markGlow } from '../../world/graphics/glow.js';

// Colours are fixed when the ring is made (markGlow boosts them once and the day/night glow level
// scales from that base), so a ring that changes colour (a giver unlocking) is made again.
export function makeRing(scene, cfg, colors = {}) {
  const color = colors.color || cfg.color;
  const color2 = colors.color2 || cfg.color2;
  const group = new THREE.Group();
  const ringMat = markGlow(new THREE.MeshBasicMaterial({ color }), 'marker');
  const innerMat = markGlow(new THREE.MeshBasicMaterial({ color: color2 }), 'marker');
  const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(cfg.radius, 0.1, 4, 24), ringMat);
  ring.rotation.x = Math.PI / 2;
  const inner = new THREE.Mesh(new THREE.TorusGeometry(cfg.radius * 0.62, 0.07, 4, 18), innerMat);
  inner.rotation.x = Math.PI / 2;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(cfg.radius, cfg.radius, cfg.height, 18, 1, true), beamMat);
  beam.position.y = cfg.height / 2;
  group.add(ring, inner, beam);
  group.visible = false;
  scene.add(group);
  return {
    group,
    /** Put the ring at (x, y, z); scale = size factor (e.g. bigger for cars). */
    place(x, y, z, scale = 1) {
      group.position.set(x, y + 0.05, z);
      group.scale.set(scale, 1, scale);
    },
    /** Spin + bob; hide when farther than visibleDistance from (px, pz). */
    animate(time, px, pz) {
      const d = Math.hypot(group.position.x - px, group.position.z - pz);
      group.visible = d < cfg.visibleDistance;
      if (!group.visible) return d;
      ring.rotation.z = time * cfg.spin * Math.PI * 2;
      inner.rotation.z = -time * cfg.spin * Math.PI * 3;
      const bob = Math.sin(time * 2.2) * cfg.bob;
      ring.position.y = 0.15 + bob + cfg.bob;
      inner.position.y = 0.55 + bob + cfg.bob;
      return d;
    },
    hide() { group.visible = false; },
    dispose() {
      group.removeFromParent();
      for (const m of [ring, inner, beam]) m.geometry.dispose();
      ringMat.dispose(); innerMat.dispose(); beamMat.dispose();
    },
  };
}
