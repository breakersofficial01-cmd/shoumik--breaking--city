// Roadmap 3 C2: the land a trip passes (travel scene). Endless strips ("chunks") of land are made
// ahead of the craft and thrown away behind it: fields with trees and village houses, a river,
// desert dunes, green hills — in turn (data/travel.json → scene.biomes). The car drives on a
// highway, the train runs on a track, the ship sails on open sea with islands, planes pass clouds.
// Roadmap 3 C7: more biome types for the trip variants (./variants.js): mountains (snowy peaks),
// sea (a coast: water on the left, beach on the right; ships pass the open sea) and city (blocks
// of buildings whose windows light up on night trips). Everything stays instanced per chunk.
// Forward = -z; the craft is at z = -distance.
//
//   const land = new Scenery(scene, sceneCfg, mode, seed)
//   land.update(distance, t)      land.dispose()
//   land.tollPlaza(z, tollCfg) -> { lift(k) }   (car trips start at a toll plaza)

import * as THREE from 'three';
import { Rng } from '../../core/rng.js';

const UP = new THREE.Vector3(0, 1, 0);

export class Scenery {
  constructor(scene, cfg, mode, seed = 1) {
    this.scene = scene;
    this.cfg = cfg;
    this.L = cfg.land;
    this.mode = mode;
    this.seed = seed;
    this.chunks = new Map();          // index -> THREE.Group
    this.width = mode === 'plane' || mode === 'heli' ? 2600 : 1400;
    this.ahead = mode === 'plane' ? 2600 : mode === 'heli' ? 1600 : 900;
    this.cycle = cfg.biomes.reduce((s, b) => s + b.length, 0);
    this.mats = new Map();
    this.geo = {
      ground: new THREE.PlaneGeometry(this.width, this.L.chunk).rotateX(-Math.PI / 2),
      crown: new THREE.ConeGeometry(3, 8, 6),
      trunk: new THREE.CylinderGeometry(0.4, 0.5, 2.4, 5),
      house: new THREE.BoxGeometry(6, 3.5, 5),
      roof: new THREE.ConeGeometry(4.6, 2.4, 4).rotateY(Math.PI / 4),
      dune: new THREE.SphereGeometry(1, 10, 6),
      hill: new THREE.ConeGeometry(1, 1, 7),
      cloud: new THREE.IcosahedronGeometry(1, 1),
      box: new THREE.BoxGeometry(1, 1, 1),
      tower: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    };
    this.night = !!cfg.night;
    this.windowsTex = null;
    this.disposables = [];
    if (mode === 'ship') this.makeSea();
  }

  mat(color, opts = {}) {
    const key = color + JSON.stringify(opts);
    if (!this.mats.has(key)) this.mats.set(key, new THREE.MeshLambertMaterial({ color, ...opts }));
    return this.mats.get(key);
  }

  biomeAt(d) {
    let x = ((d % this.cycle) + this.cycle) % this.cycle;
    for (const b of this.cfg.biomes) {
      if (x < b.length) return b;
      x -= b.length;
    }
    return this.cfg.biomes[0];
  }

  /** Instanced copies of one shape: list of [x, y, z, sx, sy, sz, rotY]. */
  instances(group, geo, mat, list) {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D();
    list.forEach(([x, y, z, sx, sy, sz, ry = 0], i) => {
      o.position.set(x, y, z);
      o.scale.set(sx, sy, sz);
      o.quaternion.setFromAxisAngle(UP, ry);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    group.add(m);
  }

  /** Random x outside the road / track corridor (|x| > clear). */
  sideX(rng, clear, spread) {
    const x = rng.range(clear, spread);
    return rng.next() < 0.5 ? -x : x;
  }

  buildChunk(i) {
    const L = this.L, C = L.chunk;
    const group = new THREE.Group();
    const z0 = -i * C;                       // near edge; the chunk runs to z0 - C
    const zc = z0 - C / 2;
    const rng = new Rng((this.seed * 7919 + i * 104729) >>> 0);
    const biome = this.biomeAt(i * C);
    const ground = this.mode !== 'ship';
    const spread = this.width / 2 - 20;
    const clear = this.mode === 'car' ? 14 : this.mode === 'train' ? 10 : 0;
    const rz = () => z0 - rng.range(0, C);

    if (ground) {
      const g = new THREE.Mesh(this.geo.ground, this.mat(biome.ground));
      g.position.set(0, 0, zc);
      group.add(g);
      // Alternate patches (paddy plots, sand ripples) as flat boxes.
      const patches = [];
      for (let k = 0; k < 10; k++) patches.push([this.sideX(rng, clear + 10, spread), 0.05, rz(), rng.range(30, 90), 0.1, rng.range(20, 60), rng.range(0, 0.4)]);
      this.instances(group, this.geo.box, this.mat(biome.alt), patches);
    }

    if (biome.type === 'river' && ground) {
      const w = new THREE.Mesh(this.geo.box, this.mat(L.water));
      w.scale.set(this.width, 0.2, C * 0.7);
      w.position.set(0, 0.12, zc);
      group.add(w);
    }
    if (biome.type === 'sea' && ground) {
      // A coast: open water on the left, from just past the road / track to the horizon.
      const edge = clear + 18, w = new THREE.Mesh(this.geo.box, this.mat(L.sea));
      w.scale.set(this.width / 2 - edge, 0.2, C + 0.5);
      w.position.set(-(edge + this.width / 2) / 2, 0.14, zc);
      group.add(w);
    }
    if (biome.type === 'mountains') this.mountains(group, rng, rz, ground ? clear + 120 : 0, spread);
    if (biome.type === 'city') this.buildings(group, rng, rz, clear + 8, ground ? spread * 0.55 : spread * 0.7);
    if (this.mode === 'ship' && biome.type === 'city' && rng.next() < 0.5) this.buildings(group, rng, rz, 260, 640);

    const trees = [], houses = [], roofs = [], dunes = [], hills = [];
    if (ground && (biome.type === 'fields' || biome.type === 'river' || biome.type === 'hills' || biome.type === 'sea')) {
      const count = biome.type === 'sea' ? L.trees / 3 : L.trees;
      for (let k = 0; k < count; k++) {
        const x = this.sideX(rng, clear + 4, spread), z = rz(), s = rng.range(0.7, 1.4);
        if (biome.type === 'river' && Math.abs(z - zc) < C * 0.36) continue;
        if (biome.type === 'sea' && x < 0) continue; // the sea side
        trees.push([x, 5 * s, z, s, s, s]);
      }
      for (let k = 0; k < L.houses && biome.type === 'fields'; k++) {
        const x = this.sideX(rng, clear + 12, spread * 0.6), z = rz(), ry = rng.range(0, Math.PI);
        houses.push([x, 1.75, z, 1, 1, 1, ry]);
        roofs.push([x, 4.7, z, 1, 1, 1, ry]);
      }
    }
    if (ground && biome.type === 'desert') {
      for (let k = 0; k < L.dunes; k++) dunes.push([this.sideX(rng, clear + 10, spread), 0, rz(), rng.range(20, 60), rng.range(4, 12), rng.range(15, 40)]);
    }
    if (ground && biome.type === 'hills') {
      for (let k = 0; k < L.hills; k++) {
        const s = rng.range(60, 160);
        hills.push([this.sideX(rng, clear + 60, spread), s * 0.35, rz(), s, s * 0.7, s]);
      }
    }
    if (this.mode === 'ship' && rng.next() < 0.5) {
      const s = rng.range(40, 120), tall = biome.type === 'mountains' ? 1.6 : biome.type === 'desert' ? 0.25 : 0.5;
      hills.push([this.sideX(rng, 180, 700), s * tall * 0.4, rz(), s, s * tall, s]);
    }
    this.instances(group, this.geo.trunk, this.mat(L.trunk), trees.map(([x, y, z, s]) => [x, 1.2 * s, z, s, s, s]));
    this.instances(group, this.geo.crown, this.mat(biome.type === 'hills' ? L.hill : L.tree), trees);
    this.instances(group, this.geo.house, this.mat(L.house), houses);
    this.instances(group, this.geo.roof, this.mat(L.roof), roofs);
    this.instances(group, this.geo.dune, this.mat(L.dune), dunes);
    const islandColor = biome.type === 'desert' ? L.dune : L.hill;
    this.instances(group, this.geo.hill, this.mat(this.mode === 'ship' ? islandColor : biome.type === 'hills' ? L.hill : L.rock), hills);

    if (this.mode === 'car') this.road(group, z0, zc, biome);
    if (this.mode === 'train') this.track(group, z0, zc, biome);
    if (this.mode === 'plane' || this.mode === 'heli') {
      const h = this.cfg.heights[this.mode];
      const clouds = [];
      for (let k = 0; k < L.clouds; k++) {
        const s = rng.range(12, 34);
        clouds.push([rng.range(-spread * 0.4, spread * 0.4), h + rng.range(-50, 70), rz(), s * 1.6, s * 0.6, s]);
      }
      this.instances(group, this.geo.cloud, this.mat(L.cloud, { transparent: true, opacity: 0.9, emissive: L.cloudGlow }), clouds);
    }
    this.scene.add(group);
    return group;
  }

  /** Big peaks with snow caps (two instanced cones per chunk). */
  mountains(group, rng, rz, clear, spread) {
    const L = this.L, rock = [], snow = [];
    for (let k = 0; k < (L.mountains ?? 4); k++) {
      const h = rng.range(140, 320), r = h * rng.range(0.7, 1.1);
      const x = this.sideX(rng, Math.max(clear, r + 40), Math.max(spread, r + 60)), z = rz(), ry = rng.range(0, 3);
      rock.push([x, h / 2, z, r, h, r, ry]);
      snow.push([x, h * 0.86, z, r * 0.3, h * 0.29, r * 0.3, ry]);
    }
    this.instances(group, this.geo.hill, this.mat(L.rock), rock);
    this.instances(group, this.geo.hill, this.mat(L.snow), snow);
  }

  /** Blocks of buildings (instanced boxes); at night their windows glow (one shared texture). */
  buildings(group, rng, rz, clear, spread) {
    const L = this.L, a = [], b = [];
    for (let k = 0; k < (L.buildings ?? 26); k++) {
      const w = rng.range(14, 30), h = rng.range(18, 90), d = rng.range(14, 30);
      (rng.next() < 0.5 ? a : b).push([this.sideX(rng, clear + w / 2, spread), 0, rz(), w, h, d]);
    }
    const tex = this.night ? this.windows() : null;
    const mat = (color) => this.mat(color, tex ? { emissive: '#ffffff', emissiveMap: tex, map: tex } : {});
    this.instances(group, this.geo.tower, mat(L.building), a);
    this.instances(group, this.geo.tower, mat(L.buildingAlt), b);
  }

  /** A small canvas of lit and dark windows, stretched over each building (made once per trip). */
  windows() {
    if (this.windowsTex) return this.windowsTex;
    const c = document.createElement('canvas');
    c.width = 32; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#0d0f16';
    x.fillRect(0, 0, 32, 64);
    const rng = new Rng(this.seed + 17);
    for (let j = 2; j < 62; j += 4) for (let i = 2; i < 30; i += 4) {
      if (rng.next() < 0.45) continue;
      x.fillStyle = rng.next() < 0.8 ? this.L.windows : '#9fd0ff';
      x.fillRect(i, j, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    this.disposables.push(tex);
    return (this.windowsTex = tex);
  }

  road(group, z0, zc, biome) {
    const L = this.L, C = L.chunk;
    const r = new THREE.Mesh(this.geo.box, this.mat(L.road));
    r.scale.set(13, 0.2, C);
    r.position.set(0, biome.type === 'river' ? 2 : 0.1, zc);
    group.add(r);
    const dashes = [], poles = [];
    for (let z = z0 - 6; z > z0 - C; z -= 12) dashes.push([0, (biome.type === 'river' ? 2 : 0.1) + 0.11, z, 0.2, 0.02, 5]);
    for (let z = z0 - 15; z > z0 - C; z -= 30) for (const x of [-8.5, 8.5]) poles.push([x, 4, z, 0.25, 8, 0.25]);
    this.instances(group, this.geo.box, this.mat(L.roadLine), dashes);
    this.instances(group, this.geo.box, this.mat(L.pole), poles);
  }

  track(group, z0, zc, biome) {
    const L = this.L, C = L.chunk;
    const y = biome.type === 'river' ? 2 : 0;
    const b = new THREE.Mesh(this.geo.box, this.mat(L.ballast));
    b.scale.set(5, 0.4, C);
    b.position.set(0, y + 0.2, zc);
    group.add(b);
    const rails = [[-0.75, y + 0.5, zc, 0.12, 0.15, C], [0.75, y + 0.5, zc, 0.12, 0.15, C]];
    this.instances(group, this.geo.box, this.mat(L.rail), rails);
    const sleepers = [];
    for (let z = z0 - 0.4; z > z0 - C; z -= 0.9) sleepers.push([0, y + 0.42, z, 2.6, 0.1, 0.25]);
    this.instances(group, this.geo.box, this.mat(L.trunk), sleepers);
  }

  makeSea() {
    const geo = new THREE.PlaneGeometry(2400, 2400, 48, 48).rotateX(-Math.PI / 2);
    this.sea = new THREE.Mesh(geo, this.mat(this.L.sea, { flatShading: true }));
    this.scene.add(this.sea);
    this.disposables.push(geo);
  }

  /** Toll plaza across the road at z (car trips). lift(k): 0 = barrier down, 1 = up. */
  tollPlaza(z, T) {
    const g = new THREE.Group();
    const box = (w, h, d, color, x, y, zz) => {
      const m = new THREE.Mesh(this.geo.box, this.mat(color));
      m.scale.set(w, h, d);
      m.position.set(x, y, z + zz);
      g.add(m);
      return m;
    };
    const [bw, bh, bd] = T.boothSize;
    for (const sx of [-1, 1]) {
      box(bw, bh, bd, T.boothColor, sx * 8.5, bh / 2, 0);
      box(0.5, T.canopyHeight, 0.5, T.boothColor, sx * 10.2, T.canopyHeight / 2, 0);
    }
    box(21, 0.6, T.canopyDepth, T.canopyColor, 0, T.canopyHeight, 0);
    box(21, 0.2, 0.3, T.stripeColor, 0, T.canopyHeight - 0.3, T.canopyDepth / 2);
    // The barrier in the car's lane (right side) pivots at its post.
    const pivot = new THREE.Group();
    pivot.position.set(7.2, 1.1, z - 1.5);
    const arm = new THREE.Mesh(this.geo.box, this.mat(T.barrierColor));
    arm.scale.set(7, 0.16, 0.16);
    arm.position.x = -3.5;
    pivot.add(arm);
    g.add(pivot);
    this.scene.add(g);
    this.plaza = g;
    return { lift: (k) => { pivot.rotation.z = -Math.min(1, Math.max(0, k)) * 1.3; } };
  }

  update(distance, t) {
    const C = this.L.chunk;
    const first = Math.floor((distance - 200) / C), last = Math.ceil((distance + this.ahead) / C);
    for (const [i, g] of this.chunks) {
      if (i >= first && i <= last) continue;
      this.scene.remove(g);
      g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      this.chunks.delete(i);
    }
    for (let i = Math.max(0, first); i <= last; i++) if (!this.chunks.has(i)) this.chunks.set(i, this.buildChunk(i));
    if (this.sea) {
      // The sea follows the ship; waves move through it.
      const pos = this.sea.geometry.attributes.position;
      const z0 = -distance;
      this.sea.position.z = z0;
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), z = pos.getZ(k) + z0;
        pos.setY(k, Math.sin(x * 0.045 + t * 1.3) * 0.5 + Math.cos(z * 0.06 - t * 1.1) * 0.6);
      }
      pos.needsUpdate = true;
      this.sea.geometry.computeVertexNormals();
    }
  }

  dispose() {
    for (const g of this.chunks.values()) {
      this.scene.remove(g);
      g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
    }
    this.chunks.clear();
    if (this.sea) this.scene.remove(this.sea);
    if (this.plaza) this.scene.remove(this.plaza);
    for (const g of Object.values(this.geo)) g.dispose();
    for (const g of this.disposables) g.dispose();
    for (const m of this.mats.values()) m.dispose();
  }
}
