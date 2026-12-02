// Ground + water look (Roadmap 2 G3) — world code, available as game.world.groundLook.
//
//   Road wear (cracks, crack webs, patches, oil stains, manhole covers), puddles that come with
//   the rain and dry with the roads, black-and-yellow painted kerbs, lake-side / river-side
//   walkways (brick pavers + a steel railing on a lowered stone wall), grass tufts + flower beds
//   in the parks and on lawns, water lilies on the lakes. The richer water itself is in water.js
//   (src/world/water.js → setLook).
//
// Quality (data/quality.json): groundWear (marks, puddles, kerbs, walkways), parkPlants (0..1
// share of the plants), parkDistance (m), waterLook. Low: all off = the ground as before.
// Settings: data/ground.json. Decal picture: 'texture.groundDecals' (painted in code, atlas.js).
// Plants: 'model.nature.parks' (Kenney Nature Kit, CC0), streamed after the start
// (data/streaming.json → areas 'parks'); plain grass until it arrives.
//
// Chunks (chunks.js → buildChunk) call:
//   edgeOptions(quality)                      → options for groundMesher (lake walkways) or null
//   buildChunk(pieces, quality, near)         → meshes: decals, puddles, railings (+ plants when near)
// Plant meshes carry userData.nearGround (shown within quality.parkDistance, chunks.js).
// Lake walkways: strips inside the lake pieces along the banks (planned at the start, wear.js →
// planWalkways). World gives each strip its own collision box (addWalkColliders): solid water on
// Low, walkable on groundWear qualities; world.heightAt adds walkHeight() and world.waterAt skips
// inWalkway() so boats keep off them.
// Debug: BC.world.groundLook.report().

import * as THREE from 'three';
import { log } from '../../core/debug.js';
import { KIND } from '../layout.js';
import { makeDecalAtlas } from './atlas.js';
import { planPiece, planWalkways, decalGeometry, railGeometry } from './wear.js';
import { COLLIDE } from '../collision.js';
import { planPlants, plantMeshes } from './parks.js';

export class GroundLook {
  /** @param {import('../world.js').World} world  @param {object} cfg data/ground.json */
  constructor(world, cfg) {
    this.world = world;
    this.cfg = cfg;
    this.px = cfg.decals.tilePixels;
    this.models = null;        // kind → { geo, width } once the park models are here
    this.plantsWanted = false; // the 'parks' stream group arrived (or the game asked for them)
    this.stats = { chunks: 0, decals: 0, puddles: 0, rails: 0, plants: 0 };
    this.strips = planWalkways(world.layout, cfg); // sets p.walkStrips on lake pieces
    this.walkActive = false;
    this.stripIds = [];
    const { assets, events } = world.game;
    assets.registerDefault('texture.groundDecals', () => makeDecalAtlas(this.px));

    this.off = events.on('stream:loaded', ({ group }) => {
      if (group !== 'parks') return;
      this.plantsWanted = true;
      if (this.world.quality?.parkPlants > 0) this.loadPlants();
    });
  }

  /** Decal picture + materials (call once, before chunks are built). */
  async init() {
    const atlas = await this.world.game.assets.load('texture.groundDecals');
    const shading = this.world.cityShading;
    // Marks on the road: same light as the ground; wet sheen + darkening in the rain (cityShading).
    this.decalMaterial = new THREE.MeshLambertMaterial({
      map: atlas, vertexColors: true, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    });
    this.decalMaterial.name = 'ground-decals';
    shading?.patchGround(this.decalMaterial);
    shading?.addWetGround(this.decalMaterial);
    const P = this.cfg.puddles;
    // Puddles: dark water that mirrors the sky (scene.environment); opacity follows the wet roads.
    this.puddleMaterial = new THREE.MeshStandardMaterial({
      map: atlas, color: P.color, roughness: P.roughness, metalness: 0, envMapIntensity: P.envIntensity,
      transparent: true, depthWrite: false, opacity: 0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    });
    this.puddleMaterial.name = 'ground-puddles';
    this.puddleMaterial.visible = false;
  }

  /** Options for groundMesher.meshGroundPiece: lake walkways on groundWear qualities. */
  edgeOptions(quality) {
    return quality?.groundWear && this.strips.length ? { walkway: true } : null;
  }

  /**
   * Collision for one lake piece (world.buildColliders): the water minus its walkway strips is
   * always solid; each strip is its own box, solid until a quality with walkways switches it off.
   * @returns {number} boxes added
   */
  addWaterColliders(col, p) {
    let x0 = p.x, z0 = p.z, x1 = p.x + p.w, z1 = p.z + p.d;
    const W = this.cfg.walkways.width;
    for (const r of p.walkStrips) {
      if (r.side === 'N') z0 += W; else if (r.side === 'S') z1 -= W; else if (r.side === 'W') x0 += W; else x1 -= W;
      this.stripIds.push(col.add(r.x0, r.z0, r.x1, r.z1, COLLIDE.SOLID));
    }
    if (x1 > x0 && z1 > z0) col.add(x0, z0, x1, z1, COLLIDE.SOLID);
    return p.walkStrips.length + 1;
  }

  /** Walkway strips walkable (Medium/High) or plain water (Low). */
  setWalkways(on) {
    this.walkActive = on && this.strips.length > 0;
    for (const id of this.stripIds) this.world.collision.setFlags(id, this.walkActive ? 0 : COLLIDE.SOLID);
  }

  /** Is (x, z) on a lake walkway that is switched on? */
  inWalkway(x, z) {
    if (!this.walkActive) return false;
    const p = this.world.layout.pieceAt(x, z);
    if (!p?.walkStrips) return false;
    for (const r of p.walkStrips) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true;
    return false;
  }

  /** Extra ground height on a walkway (kerb height), 0 elsewhere — part of world.heightAt. */
  walkHeight(x, z) {
    return this.inWalkway(x, z) ? this.world.layout.kerb : 0;
  }

  /** Download / read the park models (once). Chunks with plants are rebuilt when they arrive. */
  loadPlants() {
    if (this.plantsLoading) return this.plantsLoading;
    const id = this.cfg.parks.models;
    const { assets } = this.world.game;
    this.plantsLoading = (async () => {
      if (!assets.url(id)) return;
      try {
        const lib = await assets.load(id);
        lib.updateMatrixWorld(true);
        const models = new Map();
        lib.traverse((o) => {
          if (!o.isMesh) return;
          const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
          geo.computeBoundingBox();
          const b = geo.boundingBox;
          models.set(o.name, { geo, width: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) || 1 });
        });
        this.models = models;
        log.info(`ground look: park plants ready (${models.size} kinds)`);
        this.world.chunks.refreshNear((c) => this.chunkHasPlants(c));
      } catch (err) {
        log.warn('ground look: park plants missing — plain grass stays', err?.message || err);
      }
    })();
    return this.plantsLoading;
  }

  /** Could this chunk have plants (a park, a lake, or a block with a lawn)? */
  chunkHasPlants(chunk) {
    const L = this.world.layout;
    for (let j = chunk.j0; j <= chunk.j1; j++) {
      for (let i = chunk.i0; i <= chunk.i1; i++) {
        const p = L.piece(i, j);
        if (p && (p.kind === KIND.PARK || p.kind === KIND.WATER || p.kind === KIND.BLOCK)) return true;
      }
    }
    return false;
  }

  /**
   * Meshes for one city chunk.
   * @param {Array<object>} pieces  @param {object} quality  @param {boolean} near  (chunks.js)
   */
  buildChunk(pieces, quality, near) {
    const out = [];
    if (quality.groundWear && this.decalMaterial) {
      const flat = [], walls = [], puddles = [], rails = [];
      const ctx = { layout: this.world.layout, cfg: this.cfg };
      for (const p of pieces) {
        const m = planPiece(p, ctx);
        for (const x of m.flat) flat.push(x);
        for (const x of m.walls) walls.push(x);
        for (const x of m.puddles) puddles.push(x);
        for (const x of m.rails) rails.push(x);
      }
      const dg = decalGeometry(flat, walls, this.px);
      if (dg) out.push(this.mesh(dg, this.decalMaterial, 'ground-decals', 1));
      const pg = decalGeometry(puddles, [], this.px);
      if (pg) out.push(this.mesh(pg, this.puddleMaterial, 'ground-puddles', 2));
      const R = this.cfg.walkways.railing;
      const rg = railGeometry(rails, R, 0, R.post / 2 + 0.04);
      if (rg) {
        const r = new THREE.Mesh(rg, this.world.shared.propMaterial);
        r.name = 'lake-railings';
        out.push(r);
      }
      this.stats.decals += flat.length + walls.length;
      this.stats.puddles += puddles.length;
      this.stats.rails += rails.length;
    }
    if (near && quality.parkPlants > 0) {
      if (!this.models && this.plantsWanted) this.loadPlants();
      if (this.models) {
        const ctx = { layout: this.world.layout, cfg: this.cfg, collision: this.world.collision, waterLevel: this.world.cfg.water.level };
        const plans = pieces.map((p) => planPlants(p, ctx));
        for (const m of plantMeshes(plans, this.models, this.world.shared.propMaterial, quality.parkPlants, this.cfg.lilies.thickness ?? 0.05)) {
          m.userData.nearGround = true;
          this.stats.plants += m.count;
          out.push(m);
        }
      }
    }
    this.stats.chunks++;
    return out;
  }

  mesh(geo, material, name, order) {
    const m = new THREE.Mesh(geo, material);
    m.name = name;
    m.renderOrder = order;     // decals over the ground, puddles over the decals
    m.receiveShadow = true;    // transparent: the shadow code would skip it otherwise
    m.userData.shadowFlagged = true;
    return m;
  }

  setQuality(quality) {
    this.setWalkways(!!quality.groundWear);
    if (quality.parkPlants > 0 && this.plantsWanted) this.loadPlants();
  }

  /** Puddles follow the wet roads (weather feature: game.weather.wet, 0..1). */
  update() {
    if (!this.puddleMaterial) return;
    const wet = this.world.game.weather?.wet ?? 0;
    const P = this.cfg.puddles;
    const k = Math.min(1, wet / Math.max(0.01, P.fadeIn));
    this.puddleMaterial.opacity = k * P.opacity;
    this.puddleMaterial.visible = k > 0.01;
  }

  report() {
    return { ...this.stats, walkways: this.strips.length, walkActive: this.walkActive, plantsReady: !!this.models, plantKinds: this.models ? [...this.models.keys()] : [], puddleOpacity: +(this.puddleMaterial?.opacity ?? 0).toFixed(2) };
  }
}
