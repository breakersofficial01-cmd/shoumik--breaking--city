// World: glues the city together — layout data, chunk meshes, water, sky and collision.
// Features use it through game.world:
//   world.heightAt(x, z)        ground height
//   world.districtAt(x, z)      district entry from data/districts.json (or null)
//   world.collision             CollisionWorld (resolveCircle / raycast / isBlocked)
//   world.layout                the full city grid (roads, blocks, buildings) for minimap, traffic...
//   world.roads                 RoadNet: junctions, lanes, signals, routes, bus stops (roads.js)
//   world.ramps                 stunt ramps; their height is already part of heightAt()
//   world.landmarks             real Dhaka places, MRT / flyover, entrance markers (landmarks/index.js)
//   world.cityShading           lit windows, glowing shop signs, wet roads, load-shedding (cityShading.js)
//   world.street                street lamps, benches, bins, transformers, construction sites, footbridges (street/)
//   world.terrain               Roadmap 2 S3: the land around the city — fields, desert, beach + sea,
//                               river bridge, hills, ponds, highways (terrain/); null when switched off
//   world.areaAt(x, z)          district (city) or countryside zone — { id, name } for the HUD
//   world.waterAt(x, z, margin) Roadmap 2 S7: 'lake' | 'river' | 'sea' | null (boats, waterMap.js)
//   world.cityId                Roadmap 3: id of the city being played (data/cities.json)
//   world.groundLook            Roadmap 2 G3: road wear, puddles, painted kerbs, lake-side walkways,
//                               park grass + flowers, lilies (groundLook/); null without data/ground.json

import * as THREE from 'three';
import { log, debugLine } from '../core/debug.js';
import { CityLayout, KIND } from './layout.js';
import { ChunkManager } from './chunks.js';
import { CollisionWorld, COLLIDE } from './collision.js';
import { Water } from './water.js';
import { makeWaterAt } from './waterMap.js';
import { Sky } from './sky.js';
import { RoadNet } from './roads.js';
import { Ramps } from './ramps.js';
import { makePoleGeometry, makeTankGeometry, makeTreeGeometry } from './props.js';
import { readTreeLibrary } from './treeLibrary.js';
import { Landmarks, landmarkBlocks } from './landmarks/index.js';
import { HeroBuildings } from './hero/index.js';
import { KitBuildings } from './kitBuildings/index.js';
import { SignAtlas } from './signboards.js';
import { addNearFade, setNearFade } from './graphics/nearFade.js';
import { fontsReady } from '../ui/fonts.js';
import { CityShading } from './cityShading.js';
import { StreetDressing } from './street/index.js';
import { Terrain } from './terrain/index.js';
import { GroundLook } from './groundLook/index.js';

export class World {
  /** @param {object} game  the Game (scene, camera, config, assets) */
  constructor(game) {
    this.game = game;
    this.cfg = game.config.get('world');
    this.cityId = game.cityId || game.config.cityId || null; // Roadmap 3 (data/cities.json)
    this.root = new THREE.Group();
    this.root.name = 'world';
    game.scene.add(this.root);
  }

  async init() {
    const { assets, config, scene } = this.game;
    const t0 = performance.now();
    // Places (with their landmark plots) were loaded by the Content Service at boot.
    const places = this.game.content.get('places');
    const landmarkCfg = config.get('landmarks');
    this.layout = new CityLayout(this.cfg, config.get('districts'), landmarkBlocks(places, landmarkCfg, config.get('districts').reservedPlots?.list || []));
    log.info(`city layout: ${this.layout.pieces.length} pieces in ${(performance.now() - t0).toFixed(0)} ms`);
    // Ramps first: they remove the trees in their way before any mesh or collider exists.
    this.ramps = new Ramps(this.layout, this.cfg.ramps);
    // Landmarks plan their plots now (they plant and remove trees); meshes come further down.
    this.landmarks = new Landmarks(this.layout, places, landmarkCfg, this.cfg);
    this.ramps.surface = (x, z) => this.landmarks.heightAt(x, z);
    this.roads = new RoadNet(this.layout, config.get('traffic'));
    // Roadmap 2 S3: the countryside around the city (opens the city-limit walls, plans the land).
    this.terrain = config.has('terrain') && config.get('terrain').enabled ? new Terrain(this) : null;

    // Placeholder prop shapes go through the asset registry so real models can replace them.
    assets.registerDefault('geometry.pole', () => makePoleGeometry(this.cfg));
    assets.registerDefault('geometry.tank', () => makeTankGeometry(this.cfg));
    assets.registerDefault('geometry.tree', () => makeTreeGeometry(this.cfg));
    const [facades, ground, water, glow, poleGeo, tankGeo, treeGeo] = await assets.loadMany([
      'texture.facades', 'texture.ground', 'texture.water', 'texture.glow',
      'geometry.pole', 'geometry.tank', 'geometry.tree',
    ]);

    // Real tree models (one GLB, a node per kind; empty if it fails). 2026-12-04: the owner's
    // tree packs (textured bark + alpha-cut leaves) — see src/world/treeLibrary.js.
    assets.registerDefault('model.nature.trees', () => new THREE.Group());
    let treeModels = new Map();
    try {
      treeModels = readTreeLibrary(await assets.load('model.nature.trees'));
    } catch (err) { log.warn('trees: real models missing, simple trees everywhere', err); }

    // Shared materials: the whole static city uses just these.
    this.shared = {
      facadeMaterial: new THREE.MeshLambertMaterial({ map: facades, vertexColors: true }),
      groundMaterial: new THREE.MeshLambertMaterial({ map: ground, vertexColors: true }),
      // Trees, poles, lamps, benches...: hidden right in front of the lens (graphics/nearFade.js).
      propMaterial: addNearFade(new THREE.MeshLambertMaterial({ vertexColors: true })),
      wireMaterial: new THREE.LineBasicMaterial({ color: this.cfg.props.wire.color }),
      poleGeo, tankGeo, treeGeo, treeModels,
    };
    setNearFade(config.get('graphics').nearFade);
    // Session 7: Bangla shop signs (fonts are loaded before the world) and the night/rain shading.
    try {
      this.shared.signAtlas = new SignAtlas(config.get('signboards'));
      fontsReady().then(() => this.shared.signAtlas.repaint()); // in case the Bangla font came late
    } catch (err) {
      log.warn('signboards: could not paint the shop names, boards stay blank', err);
    }
    this.cityShading = new CityShading(this.shared, config.get('dayNight')?.windows);
    if (this.shared.signAtlas) this.cityShading.patchSigns(this.shared.signAtlas.material);

    // Roadmap 2 S1: street lamps, benches, bins, construction sites, footbridges. Planned
    // before colliders and chunks exist (it adds street trees and clears the stair strips).
    this.street = new StreetDressing(this);
    await this.street.init({ ramps: this.ramps, landmarks: this.landmarks, roads: this.roads });
    this.shared.street = this.street;

    // Roadmap 2 G3: road wear, puddles, kerb paint, walkways, park plants (Medium/High).
    const groundCfg = config.has('ground') ? config.get('ground') : null;
    if (groundCfg) {
      this.groundLook = new GroundLook(this, groundCfg);
      await this.groundLook.init();
      this.shared.groundLook = this.groundLook;
    }

    this.sky = new Sky(this.cfg, glow, scene, this.game.renderer);
    this.water = new Water(this.layout, water, this.root, config.get('graphics'), this.terrain?.waterShapes(), groundCfg?.water);
    // Roadmap 2 S7: open water for boats (lakes, river, sea) — waterMap.js.
    this.waterAt = makeWaterAt(this);
    this.chunks = new ChunkManager(this.layout, this.shared, this.root);
    this.collision = new CollisionWorld();
    // Roadmap 2 S10: tall solid things outside the city grid (airport buildings, fence) for flying:
    // groups { x0, z0, x1, z1, boxes: [{ x0, z0, x1, z1, y }] } — read by entities/aircraft/obstacles.js.
    this.skyBoxes = [];
    this.buildColliders();
    this.terrain?.init(this.collision);
    this.landmarks.groundAt = (x, z) => (this.terrain ? this.terrain.heightAt(x, z) : 0); // Roadmap 2 S6: railways follow the land
    await this.landmarks.build(this.shared, this.root, this.collision);
    if (this.terrain?.props) this.terrain.props.clearAt = (x, z) => this.landmarks.nearRailway(x, z, 7);
    const rampMesh = this.ramps.buildMesh();
    if (rampMesh) this.root.add(rampMesh);
    // 3D kit buildings (Medium/High): load now, during the loading screen, before chunks are built.
    this.hero = new HeroBuildings(this, config.get('heroBuildings'), this.root);
    if (config.get('quality').levels[this.game.qualityName]?.heroBuildings) await this.loadHero();
    // Roadmap 2 G2: real kit buildings per district (streamed) + rooftop details (Medium/High).
    if (config.has('kitBuildings')) {
      this.kit = new KitBuildings(this, config.get('kitBuildings'));
      this.shared.kit = this.kit;
    }
  }

  /** Load the kit pieces for the 3D hero buildings (once). Chunks built before are rebuilt. */
  async loadHero() {
    const url = this.game.assets.url('model.city.kitPieces');
    if (!url) return;
    const fresh = !this.hero.loading;
    await this.hero.load(url, this.game.config.get('player').spawn);
    if (fresh && this.chunks.stats.built > 0) this.chunks.disposeAll();
    this.hero.setEnabled(!!this.quality?.heroBuildings || !this.quality);
  }

  /** Register every static obstacle once. */
  buildColliders() {
    const L = this.layout;
    const col = this.collision;
    const { pole, tree } = this.cfg.props;
    let count = 0;
    for (const p of L.pieces) {
      if (p.kind === KIND.WATER && p.walkStrips && this.groundLook) {
        count += this.groundLook.addWaterColliders(col, p); // G3: lake walkways get their own boxes
      } else if (p.kind === KIND.WATER) {
        col.add(p.x, p.z, p.x + p.w, p.z + p.d, COLLIDE.SOLID); // can't walk into the lake
        count++;
      }
      if (p.pond) { col.add(p.pond.x0, p.pond.z0, p.pond.x1, p.pond.z1, COLLIDE.SOLID); count++; } // park pond
      const c = p.content;
      if (!c) continue;
      for (const b of c.buildings) col.add(b.x0, b.z0, b.x1, b.z1);
      for (const t of c.poles) col.add(t.x - pole.colliderSize / 2, t.z - pole.colliderSize / 2, t.x + pole.colliderSize / 2, t.z + pole.colliderSize / 2, COLLIDE.SOLID);
      for (const t of c.trees) col.add(t.x - tree.colliderSize / 2, t.z - tree.colliderSize / 2, t.x + tree.colliderSize / 2, t.z + tree.colliderSize / 2, COLLIDE.SOLID);
      count += c.buildings.length + c.poles.length + c.trees.length;
    }
    count += this.addWaterWallColliders(col);
    count += this.street ? this.street.addColliders(col, COLLIDE.SOLID) : 0;
    if (this.terrain) {
      log.info(`collision: ${count} boxes (+ the countryside edges)`);
      return; // the land outside is open: terrain/index.js adds the river, sea and outer edges
    }
    // City limits (north/east/west walls) and the river to the south.
    const far = 5000;
    col.add(L.minX - far, L.minZ - far, L.maxX + far, L.minZ + 0.4, COLLIDE.SOLID);
    col.add(L.minX - far, L.maxZ - 0.3, L.maxX + far, L.maxZ + far, COLLIDE.SOLID);
    col.add(L.minX - far, L.minZ - far, L.minX + 0.4, L.maxZ + far, COLLIDE.SOLID);
    col.add(L.maxX - 0.4, L.minZ - far, L.maxX + far, L.maxZ + far, COLLIDE.SOLID);
    log.info(`collision: ${count + 4} boxes`);
  }

  /**
   * 2026-12-02 fix: the low wall along a road next to water (bridges, lakeside roads, the river
   * embankment — drawn by groundMesher.js → edgeWall, railThickness inside the road edge) is solid.
   * Before, only the water beyond it was, so cars drove and parked half inside the wall.
   * Sides where a lake walkway replaces the wall are left out (the walkway has its own boxes).
   */
  addWaterWallColliders(col) {
    const L = this.layout, t = this.cfg.edges.railThickness;
    let n = 0;
    for (const p of L.pieces) {
      if (p.kind > KIND.ROAD_NS) continue; // roads and crossings only
      const x0 = p.x, z0 = p.z, x1 = p.x + p.w, z1 = p.z + p.d;
      for (const [di, dj, side, mine, box] of [
        [0, -1, 'S', 'N', [x0, z0, x1, z0 + t]],
        [0, 1, 'N', 'S', [x0, z1 - t, x1, z1]],
        [-1, 0, 'E', 'W', [x0, z0, x0 + t, z1]],
        [1, 0, 'W', 'E', [x1 - t, z0, x1, z1]],
      ]) {
        if (L.openEdges?.has(`${p.i},${p.j},${mine}`)) continue;
        const nb = L.piece(p.i + di, p.j + dj);
        const riverSide = !nb && dj === 1 && L.river?.side === 'south';
        if (!(nb?.kind === KIND.WATER && !nb.walkSides?.has(side)) && !riverSide) continue;
        col.add(box[0], box[1], box[2], box[3], COLLIDE.SOLID);
        n++;
      }
    }
    return n;
  }

  /** Roadmap 2 S9: the view distance right now (quality × the flying boost). */
  get viewDistance() {
    return (this.quality?.viewDistance ?? 300) * (this.viewBoost || 1);
  }

  /**
   * Roadmap 2 S9: grow the view while flying (1 = normal). Fog, the camera's far plane and every
   * distance-culled part follow; far city chunks are built simple (chunks.js). Cheap to call every
   * frame: it only updates when the boost really changes.
   */
  setViewBoost(k, simpleFar = true, detail = 1) {
    this.chunks.detail = detail; // Roadmap 2 S10: share of the normal view kept in full detail (planes)
    const was = this.viewBoost || 1;
    if (Math.abs(k - was) < 0.02 && !(k === 1 && was !== 1)) return;
    this.viewBoost = k;
    this.chunks.boost = k;
    this.chunks.simpleFar = simpleFar;
    if (this.quality) this.sky.setViewDistance(this.viewDistance, this.game.camera);
  }

  setQuality(quality) {
    this.quality = quality;
    this.chunks.setQuality(quality);
    if (quality.heroBuildings && this.hero && !this.hero.lib) this.loadHero();
    this.hero?.setEnabled(!!quality.heroBuildings);
    this.kit?.setQuality(quality);
    this.water.setLook(!!quality.waterLook); // G3: waves + sparkles on Medium/High
    this.groundLook?.setQuality(quality);
    this.sky.setViewDistance(this.viewDistance, this.game.camera);
    this.terrain?.setQuality(quality);
  }

  /** Ground height: road 0, sidewalk/park = kerb height, plus any stunt ramp (+ G3 lake walkways). */
  heightAt(x, z) {
    return this.layout.heightAt(x, z) + this.ramps.heightAt(x, z) + this.terrainAt(x, z)
      + (this.groundLook?.walkActive ? this.groundLook.walkHeight(x, z) : 0); // G3: lake walkways
  }

  /**
   * Height of the countryside only (0 in the city) — vehicles follow it without smoothing.
   * 2026-12-02: includes the railway's raised ballast bed, so cars drive over the track, not through it.
   */
  terrainAt(x, z) {
    const land = this.terrain ? this.terrain.heightAt(x, z) : 0;
    const rails = this.landmarks?.railways?.length ? this.landmarks.railBedAt(x, z) : -Infinity;
    return rails > land ? rails : land;
  }

  districtAt(x, z) {
    return this.layout.districtAt(x, z);
  }

  /** City district, or the countryside zone outside the city (for names on the HUD). */
  areaAt(x, z) {
    return this.layout.districtAt(x, z) || this.terrain?.zoneAt(x, z) || null;
  }

  /** Loading-screen build of everything in view of (x, z). */
  buildAround(x, z, onProgress) {
    if (this.terrain && this.quality) this.terrain.update({ x, z }, this.quality.viewDistance, this.game.camera, true);
    return this.chunks.buildAround(x, z, onProgress);
  }

  /** @param {{x:number, z:number}} focus  where the player is */
  update(dt, focus) {
    this.chunks.update(focus.x, focus.z);
    this.water.update(dt, this.game.weather?.rain ?? 0);
    this.groundLook?.update();
    this.sky.update(this.game.camera);
    const view = this.viewDistance; // Roadmap 2 S9: bigger while flying high
    this.landmarks.update(focus, view);
    this.hero.update(focus, view);
    this.kit?.update();
    this.street.update(focus, this.quality.viewDistance);
    this.terrain?.update(focus, view, this.game.camera);
    debugLine('chunks', `chunks ${this.chunks.stats.visible}/${this.chunks.stats.built} simple ${this.chunks.stats.simple} queue ${this.chunks.queue.length}${this.viewBoost > 1 ? ` view ${view.toFixed(0)} m` : ''}`);
  }
}
