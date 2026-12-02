// Real 3D kit buildings per district + rooftop details (Roadmap 2 G2).
// Kenney City Kit Commercial / Suburban / Industrial (CC0), packed by
// tools/building-kit/pack-buildings.js into assets/city/kenney-<pack>.glb. Settings:
// data/kitBuildings.json; per quality: data/quality.json → kitBuildings, kitDistance,
// kitChunkTriangles, roofDetails.
//
// How it fits together
//   - Streaming: every district names its groups in data/kitBuildings.json; the groups are in
//     data/streaming.json → areas (downloaded when Shoumik comes near). On 'stream:loaded' the
//     district's packs are read (readPack) and the district becomes READY. Chunks near Shoumik that
//     were built before are marked for a rebuild (chunks.js picks them up within its time budget).
//   - Chunks (chunks.js → buildChunk) call:
//       kit.active(quality)                 kit buildings on this quality?
//       kit.choose(b, districtIndex)         choice or null (only for READY districts)
//       kit.build(list, roofs, quality)      → meshes for the chunk (solid + glass + roof details)
//     A kit building's code walls go into a separate 'far' mesh: near Shoumik (kitDistance) the
//     kit model shows, further away the cheap code walls (chunks.js → kitDetail toggles them).
//   - Low quality, a missing pack, or a building that no model fits = the code-built building.
//   - protect(x, z): wall posters and roof billboards (features/posters) keep their code building,
//     so a poster is never hidden inside a kit wall.
// Debug: BC.world.kit.report() (in the console: game.world.kit.report()).

import * as THREE from 'three';
import { log, debugLine } from '../../core/debug.js';
import { readPack, choose, bakeBuilding, roofSpots, h01 } from './pick.js';
import { makeRoofKit, planRoof, mergeRoofItems } from './roofs.js';

export class KitBuildings {
  /** @param {object} world  @param {object} cfg data/kitBuildings.json */
  constructor(world, cfg) {
    this.world = world;
    this.cfg = cfg;
    this.libs = new Map();          // pack id → Map(model → entry)
    this.ready = new Set();         // district ids whose packs are here
    this.loading = new Map();       // pack id → Promise
    this.protected = [];            // { x, z, r }: buildings here stay code-built
    this.stats = { buildings: 0, tris: 0, roofItems: 0 }; // totals baked since the start (debug)
    this.roofKit = makeRoofKit(cfg.roof.kinds);
    // District index (layout.districts order) → id + settings.
    this.byIndex = world.layout.districts.map((d) => ({ id: d.id, D: cfg.districts[d.id] || null }));
    this.groupToDistrict = new Map();
    for (const [id, D] of Object.entries(cfg.districts)) for (const g of D.groups || []) this.groupToDistrict.set(g, id);

    // Materials: vertex-coloured walls (cheap Lambert, like the code-built facades) and glass
    // that reflects the sky and lights some windows at night (world/cityShading.js).
    this.solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.solidMaterial.name = 'kit-solid';
    const G = cfg.glass;
    this.glassMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: G.roughness, metalness: G.metalness, envMapIntensity: G.envMapIntensity });
    this.glassMaterial.name = 'kit-glass';
    world.cityShading?.patchKitGlass(this.glassMaterial, G);
    world.cityShading?.addWetMaterial(this.solidMaterial);
    this.glassColors = G.colors.map((c) => new THREE.Color(c));

    this.off = world.game.events.on('stream:loaded', ({ group }) => {
      const id = this.groupToDistrict.get(group);
      if (id) this.loadDistrict(id);
    });
  }

  /** Kit buildings shown on this quality level? */
  active(quality) {
    return !!quality?.kitBuildings;
  }

  /** Download / read the packs of one district, then rebuild its near chunks. */
  async loadDistrict(id) {
    if (this.ready.has(id) || !this.active(this.world.quality)) return;
    const D = this.cfg.districts[id];
    const packs = new Set(Object.keys(D.sets).map((s) => this.cfg.sets[s]?.pack).filter(Boolean));
    await Promise.all([...packs].map((p) => this.loadPack(p)));
    if (![...packs].some((p) => this.libs.has(p))) return; // nothing arrived: stay code-built
    this.ready.add(id);
    const index = this.byIndex.findIndex((d) => d.id === id);
    this.world.chunks.refreshNear((chunk) => this.chunkHasDistrict(chunk, index));
    log.info(`kit buildings: ${id} ready (${[...packs].join(', ')})`);
  }

  /** One pack through the asset registry (the streamer already started the download). */
  loadPack(packId) {
    if (this.loading.has(packId)) return this.loading.get(packId);
    const assetId = this.cfg.packs[packId];
    const task = (async () => {
      if (!assetId || !this.world.game.assets.url(assetId)) return;
      try {
        const scene = await this.world.game.assets.load(assetId);
        this.libs.set(packId, readPack(scene, packId));
      } catch (err) {
        log.warn(`kit buildings: pack ${packId} failed — code-built buildings stay`, err?.message || err);
      }
    })();
    this.loading.set(packId, task);
    return task;
  }

  /** Does any piece of this chunk belong to the district? */
  chunkHasDistrict(chunk, index) {
    const L = this.world.layout;
    for (let j = chunk.j0; j <= chunk.j1; j++) for (let i = chunk.i0; i <= chunk.i1; i++) {
      if (L.piece(i, j)?.district === index) return true;
    }
    return false;
  }

  /** Keep the code-built building at this spot (wall posters / billboards are drawn on it). */
  protect(x, z, r = 1.5) {
    this.protected.push({ x, z, r });
  }

  isProtected(b) {
    for (const p of this.protected) {
      const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1), dz = Math.max(b.z0 - p.z, 0, p.z - b.z1);
      if (dx * dx + dz * dz < p.r * p.r) return true;
    }
    return false;
  }

  /**
   * A kit model for this building, or null. Cached on the building (b.kitChoice) per quality:
   * the choice never changes, only whether the district is ready.
   */
  choose(b, districtIndex) {
    const d = this.byIndex[districtIndex];
    if (!d?.D || !this.ready.has(d.id)) return null;
    if (b.hero || b.construction) return null;
    if (b.kitChoice !== undefined) return b.kitChoice;
    b.kitChoice = this.isProtected(b) ? null : choose(b, d.D, this.cfg.sets, this.libs, this.cfg.fit);
    return b.kitChoice;
  }

  /**
   * Meshes for one chunk.
   * @param {Array<{b:object, c:object, baseY:number}>} list   kit buildings of the chunk
   * @param {Array<{b:object, baseY:number, district:number, tanks:Array}>} roofs  every building
   *        whose roof gets details (code-built ones: c = null)
   * @param {object} quality
   * @returns {THREE.Mesh[]}  flagged userData.nearKit (chunks.js shows them only near Shoumik)
   */
  build(list, roofs, quality) {
    const out = [];
    if (list.length) {
      const solid = { P: [], N: [], C: [], I: [] };
      const glass = { P: [], N: [], C: [], I: [], L: [] };
      const G = this.cfg.glass;
      let tris = 0;
      for (const { b, c, baseY } of list) {
        const wall = new THREE.Color(b.wall).multiplyScalar(this.cfg.wallBrightness);
        const glassCol = this.glassColors[Math.floor(h01(b.seed, 711) * this.glassColors.length)];
        tris += bakeBuilding({ solid, glass }, c, b, baseY, { wall, glass: glassCol, litShare: G.litShare });
      }
      const mesh = (buf, material, name) => {
        if (!buf.I.length) return;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(buf.P, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.N, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(buf.C, 3));
        if (buf.L) g.setAttribute('lit', new THREE.Float32BufferAttribute(buf.L, 1));
        g.setIndex(buf.P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(buf.I, 1) : new THREE.Uint16BufferAttribute(buf.I, 1));
        g.computeBoundingSphere();
        const m = new THREE.Mesh(g, material);
        m.name = name;
        m.userData.nearKit = true;
        out.push(m);
      };
      mesh(solid, this.solidMaterial, 'kit-buildings');
      mesh(glass, this.glassMaterial, 'kit-glass');
      this.stats.buildings += list.length;
      this.stats.tris += tris;
    }
    if (quality.roofDetails && roofs.length) {
      const items = [];
      const R = this.cfg.roof;
      for (const r of roofs) {
        const { b, c, baseY } = r;
        const avoid = r.tanks.map((t) => ({ x: t.x, z: t.z, r: 0.9 }));
        const district = this.byIndex[r.district]?.id;
        if (c) {
          if (!c.entry.flat) continue; // pitched roofs: nothing on top
          planRoof(b, { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, y: baseY + b.h, spots: roofSpots(c, b), kit: true }, R, district, avoid, items);
        } else {
          planRoof(b, { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, y: baseY + b.h }, R, district, avoid, items);
        }
      }
      const geo = mergeRoofItems(items, this.roofKit);
      if (geo) {
        const m = new THREE.Mesh(geo, this.world.shared.propMaterial);
        m.name = 'roof-details';
        m.userData.nearKit = true;
        out.push(m);
        this.stats.roofItems += items.length;
      }
    }
    return out;
  }

  /** Quality changed (Settings / automatic): districts streamed on Low get their models now. */
  setQuality(quality) {
    if (!this.active(quality)) return;
    const done = this.world.game.streamer?.areasDone;
    if (!done) return;
    for (const [group, id] of this.groupToDistrict) if (done.has(group)) this.loadDistrict(id);
  }

  update() {
    const q = this.world.quality;
    if (!this.active(q) && !q?.roofDetails) return;
    debugLine('kit', `kit buildings: ${[...this.ready].length} districts ready · ${this.world.chunks.kitTris()} k tris near`);
  }

  /** Debug summary (also used by tools/building-check.js). */
  report() {
    return {
      ready: [...this.ready], packs: [...this.libs.keys()],
      models: [...this.libs.values()].reduce((n, l) => n + l.size, 0),
      withWalls: [...this.libs.values()].reduce((n, l) => n + [...l.values()].filter((e) => e.wall).length, 0),
      protected: this.protected.length,
      nearTris: this.world.chunks.kitTris() * 1000,
    };
  }

  dispose() {
    this.off?.();
  }
}
