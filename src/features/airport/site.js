// Site (Roadmap 2 S10): a code-built place on a terrain pad (the airport, Sonali Town). Used only
// by the airport feature. Wraps the landmark Kit (src/world/landmarks/kit.js) in the pad's frame
// and collects what the place adds to the world:
//   site.k          the Kit (local metres from the pad centre: x east, z south, y up)
//   site.solid(x0, z0, x1, z1, h, camera)   a collider people / cars stop at AND a sky box h metres
//                   tall that helicopters and planes crash into (world.skyBoxes)
//   site.sky(x0, z0, x1, z1, h)            only a sky box (e.g. the fence is solid for walkers via
//                   solid(), wings only hit it on the ground)
//   site.add(obj)   an extra mesh (boards, parked planes) — removed by dispose()
//   await site.finish()   merges everything into a lit + a glow + a sign mesh, adds the colliders
//                   and sky boxes, puts the group in the scene
//   site.dispose()

import * as THREE from 'three';
import { Kit } from '../../world/landmarks/kit.js';
import { GeoBuilder } from '../../world/geoBuilder.js';
import { markGlow } from '../../world/graphics/glow.js';
import { COLLIDE } from '../../world/collision.js';

export class Site {
  constructor(game, frame, name) {
    this.game = game;
    this.frame = frame;
    this.b = { lit: new GeoBuilder(), glow: new GeoBuilder(), sign: new GeoBuilder() };
    this.k = new Kit(this.b, { cx: frame.cx, cz: frame.cz, y: frame.y, angle: frame.angle });
    this.boxes = [];
    this.group = new THREE.Group();
    this.group.name = name;
    this.owned = [];
    this.colliderIds = [];
    this.skyGroup = null;
  }

  solid(x0, z0, x1, z1, h, camera = true) {
    this.k.solid(x0, z0, x1, z1, camera);
    if (h > 0) this.sky(x0, z0, x1, z1, h);
  }

  sky(x0, z0, x1, z1, h) {
    const a = this.frame.toWorld(x0, z0), b = this.frame.toWorld(x1, z1);
    this.boxes.push({ x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z), y: this.frame.y + h });
  }

  add(obj) {
    this.group.add(obj);
    return obj;
  }

  /** Keep a geometry / material / texture to free in dispose(). */
  own(...things) {
    this.owned.push(...things);
    return things[0];
  }

  async finish() {
    const g = this.game;
    const mats = g.world.landmarks?.materials;
    const lit = mats?.lit || new THREE.MeshLambertMaterial({ vertexColors: true });
    const glow = mats?.glow || markGlow(new THREE.MeshBasicMaterial({ vertexColors: true }), 'glow');
    for (const [key, mat] of [['lit', lit], ['glow', glow]]) {
      if (!this.b[key].count) continue;
      const mesh = new THREE.Mesh(this.b[key].build(), mat);
      mesh.name = `${this.group.name}-${key}`;
      mesh.receiveShadow = key === 'lit';
      if (key === 'glow') mesh.userData.noCastShadow = true;
      this.owned.push(mesh.geometry);
      this.group.add(mesh);
    }
    g.scene.add(this.group);
    const col = g.world.collision;
    for (const c of this.k.colliders) this.colliderIds.push(col.add(c.x0, c.z0, c.x1, c.z1, c.camera ? COLLIDE.SOLID | COLLIDE.CAMERA : COLLIDE.SOLID));
    if (this.boxes.length) {
      const B = this.boxes;
      this.skyGroup = {
        x0: Math.min(...B.map((b) => b.x0)), z0: Math.min(...B.map((b) => b.z0)),
        x1: Math.max(...B.map((b) => b.x1)), z1: Math.max(...B.map((b) => b.z1)), boxes: B,
      };
      g.world.skyBoxes.push(this.skyGroup);
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const o of this.owned) o.dispose?.(); // only what this site made (never shared plane geometry)
    this.owned = [];
    for (const id of this.colliderIds) this.game.world.collision.setFlags(id, 0);
    this.colliderIds = [];
    const list = this.game.world.skyBoxes;
    if (this.skyGroup && list.includes(this.skyGroup)) list.splice(list.indexOf(this.skyGroup), 1);
  }
}
