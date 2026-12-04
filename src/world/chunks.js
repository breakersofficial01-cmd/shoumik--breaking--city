// Chunk manager: the city is drawn in square chunks. Only chunks near the player exist as
// meshes; far ones are hidden and then thrown away. New chunks are built a little per frame
// so the game never freezes. Each chunk = merged static geometry (2 draw calls) + instanced
// props + wires.
// Roadmap 2 G2: chunks within quality.kitDistance are built "near": some buildings get real
// kit models (src/world/kitBuildings/) and roofs get AC units, dishes, solar panels, tanks. A
// near chunk also keeps the plain walls of its kit buildings in a 'far' mesh, shown instead of
// the models once Shoumik walks away (kitDetail). Chunks built far are rebuilt near when he comes
// close (userData.nearBuilt), and again when a district's kit models arrive (refreshNear).

import * as THREE from 'three';
import { hashInts } from '../core/rng.js';
import { GeoBuilder } from './geoBuilder.js';
import { meshBuilding } from './buildingMesher.js';
import { meshGroundPiece } from './groundMesher.js';
import { buildProps, buildWires } from './props.js';

export class ChunkManager {
  /**
   * @param {import('./layout.js').CityLayout} layout
   * @param {object} shared  materials + prop geometries (made in world.js)
   */
  constructor(layout, shared, parent) {
    this.layout = layout;
    this.world = layout.world;
    this.shared = shared;
    this.group = new THREE.Group();
    this.group.name = 'city-chunks';
    parent.add(this.group);
    this.quality = null;
    this.span = this.world.chunk.cells * 2; // pieces per chunk side
    this.nx = Math.ceil(layout.nI / this.span);
    this.nz = Math.ceil(layout.nJ / this.span);
    /** @type {Array<object>} */
    this.chunks = [];
    for (let cj = 0; cj < this.nz; cj++) {
      for (let ci = 0; ci < this.nx; ci++) {
        // Data piece indices (Roadmap 3 C3: the grid may start at a negative row, layout.j0).
        const i0 = layout.i0 + ci * this.span, j0 = layout.j0 + cj * this.span;
        const i1 = Math.min(layout.i0 + layout.nI, i0 + this.span) - 1;
        const j1 = Math.min(layout.j0 + layout.nJ, j0 + this.span) - 1;
        this.chunks.push({
          ci, cj, i0, j0, i1, j1,
          minX: layout.px(i0), minZ: layout.pz(j0),
          maxX: layout.px(i1) + layout.pw(i1), maxZ: layout.pz(j1) + layout.pw(j1),
          node: null, dist: 0,
        });
      }
    }
    this.queue = [];
    this.stats = { built: 0, visible: 0, simple: 0 };
    // Roadmap 2 S9: while flying the view grows (world.setViewBoost). Chunks beyond the normal
    // view distance are then built SIMPLE (ground + walls only: no props, signs, wires, street
    // furniture, balconies) and rebuilt in full detail when Shoumik comes near again.
    this.boost = 1;
    this.simpleFar = true;
    // Roadmap 2 S10: fast planes. detail = share of the normal view built in full detail while the
    // view is boosted (1 = all of it, like S9); lead = metres ahead of the player (his velocity × a
    // few seconds) that the build queue sorts by, so the chunks he flies into come first.
    this.detail = 1;
    this.lead = { x: 0, z: 0 };
  }

  /** Normal-detail distance right now (smaller while a fast plane flies high, see detail). */
  get detailDistance() {
    return this.quality.viewDistance * (this.boost > 1 ? this.detail : 1);
  }

  setQuality(quality) {
    const rebuild = this.quality && (
      this.quality.propDensity !== quality.propDensity || this.quality.balconies !== quality.balconies ||
      this.quality.wires !== quality.wires || this.quality.realTrees !== quality.realTrees || this.quality.treeShadows !== quality.treeShadows || this.quality.heroBuildings !== quality.heroBuildings || this.quality.wireStrandScale !== quality.wireStrandScale ||
      this.quality.kitBuildings !== quality.kitBuildings || this.quality.roofDetails !== quality.roofDetails || this.quality.kitChunkTriangles !== quality.kitChunkTriangles ||
      this.quality.groundWear !== quality.groundWear || this.quality.parkPlants !== quality.parkPlants);
    this.quality = quality;
    if (rebuild) this.disposeAll();
  }

  /**
   * Roadmap 2 G2: should this chunk be built with kit buildings / rooftop details now?
   * G3: also park plants and lake lilies (quality.parkPlants, within quality.parkDistance).
   */
  wantNear(chunk) {
    const kit = this.shared.kit, q = this.quality;
    const kitWants = !!kit && (kit.active(q) || q.roofDetails);
    const plants = !!this.shared.groundLook && q.parkPlants > 0;
    if (!kitWants && !plants) return false;
    const reach = Math.max(kitWants ? (q.kitDistance ?? 0) : 0, plants ? (q.parkDistance ?? 0) : 0);
    return chunk.dist <= reach && !(this.boost > 1 && chunk.dist > this.detailDistance);
  }

  /** Roadmap 2 G2: rebuild these chunks near Shoumik (a district's kit models have arrived). */
  refreshNear(predicate) {
    for (const c of this.chunks) if (c.node?.userData.nearBuilt && predicate(c)) c.node.userData.nearBuilt = false;
  }

  /** Roadmap 2 G2: triangles of kit buildings + roof details shown right now (thousands). */
  kitTris() {
    let t = 0;
    for (const c of this.chunks) {
      if (!c.node?.visible) continue;
      for (const o of c.node.children) if (o.userData.nearKit && o.visible && o.geometry) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    }
    return Math.round(t / 1000);
  }

  /** Distance from a point to a chunk's rectangle (0 when inside). */
  distanceTo(chunk, x, z) {
    const dx = Math.max(chunk.minX - x, 0, x - chunk.maxX);
    const dz = Math.max(chunk.minZ - z, 0, z - chunk.maxZ);
    return Math.hypot(dx, dz);
  }

  buildChunk(chunk) {
    const { layout, world, shared } = this;
    const simple = this.boost > 1 && this.simpleFar && chunk.dist > this.detailDistance;
    const quality = simple ? { ...this.quality, balconies: false } : this.quality;
    if (chunk.node) this.disposeChunk(chunk); // a simple chunk being rebuilt in full detail
    const facades = new GeoBuilder();
    const ground = new GeoBuilder();
    const signGb = new GeoBuilder();
    const signs = shared.signAtlas && !simple ? { gb: signGb, atlas: shared.signAtlas } : null;
    const lists = { poles: [], tanks: [], trees: [] };
    const wires = [];
    const pieces = [];
    // Roadmap 2 G2: kit buildings + rooftop details (near chunks only).
    const kit = shared.kit;
    const near = !simple && this.wantNear(chunk);
    const kitOn = near && !!kit?.active(quality);
    const edgeOpts = simple ? null : shared.groundLook?.edgeOptions(quality); // G3: low bank wall + railing
    const farWalls = new GeoBuilder();     // plain walls of the kit buildings (shown when far)
    const kitList = [], roofList = [];
    let kitTris = 0;
    for (let j = chunk.j0; j <= chunk.j1; j++) {
      for (let i = chunk.i0; i <= chunk.i1; i++) {
        const p = layout.piece(i, j);
        pieces.push(p);
        meshGroundPiece(ground, layout, p, edgeOpts);
        const c = p.content;
        if (!c) continue;
        if (simple) {
          for (const b of c.buildings) meshBuilding(facades, b, world.buildings, layout.districts[p.district].palette, p.y, quality, null);
          continue;
        }
        const palette = layout.districts[p.district].palette;
        const dropTanks = [];
        for (const b of c.buildings) {
          let choice = kitOn ? kit.choose(b, p.district) : null;
          if (choice && kitTris + choice.entry.tris > (quality.kitChunkTriangles ?? Infinity)) choice = null; // budget
          if (choice) {
            kitTris += choice.entry.tris;
            meshBuilding(facades, b, world.buildings, palette, p.y, quality, signs, 'shell');
            meshBuilding(farWalls, b, world.buildings, palette, p.y, quality, null, 'far');
            kitList.push({ b, c: choice, baseY: p.y });
            if (!choice.entry.flat) dropTanks.push(b); // pitched roof: no tank on the ridge
          } else meshBuilding(facades, b, world.buildings, palette, p.y, quality, signs);
          if (near && kit && quality.roofDetails) {
            const tanks = c.tanks.filter((t) => t.x > b.x0 && t.x < b.x1 && t.z > b.z0 && t.z < b.z1);
            roofList.push({ b, c: choice, baseY: p.y, district: p.district, tanks });
          }
        }
        for (const x of c.poles) lists.poles.push(x);
        for (const x of c.tanks) if (!dropTanks.some((b) => x.x > b.x0 && x.x < b.x1 && x.z > b.z0 && x.z < b.z1)) lists.tanks.push(x);
        for (const x of c.trees) lists.trees.push(x);
        for (const x of c.wires) wires.push(x);
      }
    }
    const node = new THREE.Group();
    node.name = `chunk-${chunk.ci}-${chunk.cj}`;
    if (!ground.isEmpty) node.add(new THREE.Mesh(ground.build(), shared.groundMaterial));
    if (!facades.isEmpty) node.add(new THREE.Mesh(facades.build(), shared.facadeMaterial));
    if (!signGb.isEmpty) node.add(new THREE.Mesh(signGb.build(), shared.signAtlas.material)); // Bangla shop signs
    node.userData.simple = simple;
    node.userData.signSpots = signGb.signSpots || null; // G4: wet-road reflections of the shop signs
    node.userData.nearBuilt = near;
    if (near && kit) {
      for (const m of kit.build(kitList, roofList, quality)) node.add(m);
      if (!farWalls.isEmpty) {
        const far = new THREE.Mesh(farWalls.build(), shared.facadeMaterial);
        far.name = 'kit-far-walls';
        far.userData.farKit = true;
        far.visible = false;
        node.add(far);
      }
    }
    if (simple) {
      this.stats.simple++;
      node.traverse((o) => { o.matrixAutoUpdate = false; });
      chunk.node = node;
      this.group.add(node);
      this.stats.built++;
      return;
    }
    const districtOf = (x, z) => layout.districtAt(x, z)?.id || null;
    for (const mesh of buildProps(lists, world, shared, quality, layout.kerb, districtOf)) node.add(mesh);
    // Roadmap 2 S1: lamps, benches, bins, transformers, scaffolding... (src/world/street/).
    if (shared.street) for (const mesh of shared.street.buildChunk(pieces, quality)) node.add(mesh);
    // Roadmap 2 G3: road wear, puddles, kerb paint, lake railings; park plants + lilies when near.
    if (shared.groundLook) for (const mesh of shared.groundLook.buildChunk(pieces, quality, near)) node.add(mesh);
    // Seeded by the chunk's place in data units (Roadmap 3 C3: the same as before the city grew).
    const lines = buildWires(wires, world, shared, quality, hashInts(layout.seed, Math.floor(chunk.i0 / this.span), Math.floor(chunk.j0 / this.span), 9));
    if (lines) node.add(lines);
    node.traverse((o) => { o.matrixAutoUpdate = false; });
    chunk.node = node;
    this.group.add(node);
    this.stats.built++;
  }

  disposeChunk(chunk) {
    if (!chunk.node) return;
    this.group.remove(chunk.node);
    if (chunk.node.userData.simple) this.stats.simple--;
    chunk.node.traverse((o) => {
      // Shared prop geometries and all materials are reused, so only free per-chunk geometry.
      if (o.isInstancedMesh) o.dispose();
      else if (o.geometry) o.geometry.dispose();
    });
    chunk.node = null;
    this.stats.built--;
  }

  disposeAll() {
    for (const c of this.chunks) this.disposeChunk(c);
    this.queue.length = 0;
  }

  /** Roadmap 2 G2: kit models + roof details near the player, their plain walls further away. */
  kitDetail(c) {
    if (!c.node.userData.nearBuilt) return;
    const near = c.dist <= (this.quality.kitDistance ?? 0) + (this.world.chunk.kitHysteresis ?? 40);
    for (const o of c.node.children) {
      if (o.userData.nearKit) o.visible = near;
      else if (o.userData.farKit) o.visible = !near;
    }
  }

  /** Roadmap 2 G3: park plants and lilies only within quality.parkDistance (+ hysteresis). */
  groundDetail(c) {
    if (!c.node.userData.nearBuilt) return;
    const near = c.dist <= (this.quality.parkDistance ?? 0) + (this.world.chunk.kitHysteresis ?? 40) / 2;
    for (const o of c.node.children) if (o.userData.nearGround) o.visible = near;
  }

  /** Real tree models near the player, simple trees further away (Roadmap 2 G1). */
  treeDetail(c) {
    // data/quality.json → realTreeDistance (per quality level) wins over the world default.
    const near = c.dist <= (this.quality.realTreeDistance ?? this.world.props.tree.models?.nearDistance ?? 0);
    for (const o of c.node.children) {
      if (o.userData.nearTrees) o.visible = near;
      else if (o.userData.farTrees) o.visible = !near;
    }
  }

  /** Decide which chunks are needed around (x, z); show/hide/queue/unload. */
  refresh(x, z) {
    const detail = this.detailDistance;
    const view = this.quality.viewDistance * this.boost;
    const unload = view + this.world.chunk.unloadMargin;
    this.queue.length = 0;
    let visible = 0;
    for (const c of this.chunks) {
      c.dist = this.distanceTo(c, x, z);
      if (c.dist <= view) {
        if (c.node) {
          c.node.visible = true; visible++;
          if (c.node.userData.simple) { if (c.dist <= detail) this.queue.push(c); } // near again: full detail
          else {
            this.treeDetail(c);
            this.kitDetail(c);
            this.groundDetail(c);
            if (!c.node.userData.nearBuilt && this.wantNear(c)) this.queue.push(c); // G2: rebuild near
          }
        } else this.queue.push(c);
      } else if (c.node) {
        c.node.visible = false;
        if (c.dist > unload) this.disposeChunk(c);
      }
    }
    if (this.lead.x || this.lead.z) {
      const lx = x + this.lead.x, lz = z + this.lead.z;
      for (const c of this.queue) c.order = this.distanceTo(c, lx, lz);
      this.queue.sort((a, b) => a.order - b.order);
    } else this.queue.sort((a, b) => a.dist - b.dist);
    this.stats.visible = visible;
  }

  /** Call every frame: builds queued chunks within the quality's time budget. */
  update(x, z) {
    this.refresh(x, z);
    if (this.queue.length === 0) return;
    const start = performance.now();
    do {
      this.buildChunk(this.queue.shift());
    } while (this.queue.length && performance.now() - start < this.quality.chunkBuildMs);
  }

  /** Build everything in view right now (loading screen). Yields so the bar can move. */
  async buildAround(x, z, onProgress) {
    this.refresh(x, z);
    const total = this.queue.length || 1;
    let done = 0;
    while (this.queue.length) {
      this.buildChunk(this.queue.shift());
      onProgress?.(++done / total);
      await new Promise((r) => setTimeout(r, 0));
    }
    this.refresh(x, z);
  }
}
