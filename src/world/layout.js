// City layout: turns data/world.json + data/districts.json into a grid of "pieces".
// PURE DATA — no Three.js here. Meshes are built later, chunk by chunk (chunks.js).
//
// THE GRID. The city is cols x rows big blocks separated by roads. It is stored as a grid
// of pieces, (2*cols+1) x (2*rows+1):
//     i even = a road column,  i odd = a block column     (same for j / rows)
//     (even,even) road crossing   (odd,even) east-west road
//     (even,odd)  north-south road (odd,odd)  city block
// "Areas" (lakes, parks, plazas) take over blocks AND the roads between them, unless a
// road is listed as a bridge.
//
// GRID UNITS NEVER MOVE (Roadmap 3 C3). Every col/row in data/*.json (and in the Google
// Sheet) is a "data" coordinate: junction (0, 0) is the north-west corner of the FIRST city
// (14 x 16 blocks), and its metres never change. The city grew by adding blocks on the east
// (cols 14..19) and on the NORTH (rows -6..-1, so the Buriganga stays at Old Dhaka's south
// edge). data/world.json → grid.origin = { col, row } = the data coordinate of the grid's
// north-west block (now 0, -6); grid.anchor = { cols, rows } = the first city's size, which
// fixes where the metres are measured from. Piece indices (p.i, p.j, layout.piece(i, j)) are
// data indices too (i = 2 * col + 1 for a block, may be negative), so `piece(2 * c + 1, 2 * r + 1)`
// keeps working everywhere. Ranges: cols col0 .. col1 - 1 (blocks), junctions col0 .. col1
// (same for rows); nI / nJ = how many pieces; i0 / j0 = the first piece index.
//
// The same seed always gives the same city (fixed seed, CLAUDE.md).

import { Rng, hashInts } from '../core/rng.js';
import { generateBlock, generateLandmarkBlock, scatterTrees } from './blockgen.js';

export const KIND = { CROSSING: 0, ROAD_EW: 1, ROAD_NS: 2, BLOCK: 3, WATER: 4, PARK: 5, PLAZA: 6 };
// 'pond' (Roadmap 2 S3) = a park with a stone-edged pond in the middle of each of its blocks.
const AREA_KIND = { water: KIND.WATER, park: KIND.PARK, plaza: KIND.PLAZA, pond: KIND.PARK };

export const isRoad = (p) => p.kind <= KIND.ROAD_NS;
export const isRaised = (p) => p.kind === KIND.BLOCK || p.kind === KIND.PARK || p.kind === KIND.PLAZA;

export class CityLayout {
  /** @param {Map<string,{id:string, ground:string}>} [landmarkBlocks]  "col,row" → landmark plot (see landmarks/index.js) */
  constructor(world, districtsCfg, landmarkBlocks = new Map()) {
    this.landmarkBlocks = landmarkBlocks;
    const g = world.grid;
    this.world = world;
    this.seed = world.seed;
    this.cols = g.cols;
    this.rows = g.rows;
    this.P = g.pitch;
    this.W = g.roadWidth;
    this.kerb = g.kerbHeight;
    // Data-coordinate ranges (see GRID UNITS above).
    this.col0 = g.origin?.col ?? 0;
    this.row0 = g.origin?.row ?? 0;
    this.col1 = this.col0 + this.cols;
    this.row1 = this.row0 + this.rows;
    this.i0 = 2 * this.col0;
    this.j0 = 2 * this.row0;
    // Metres of data junction (0, 0)'s north-west road edge: fixed by the anchor (first city) size.
    const anchor = g.anchor || { cols: this.cols, rows: this.rows };
    this.anchor = anchor;
    this.ox = -(anchor.cols * this.P + this.W) / 2;
    this.oz = -(anchor.rows * this.P + this.W) / 2;
    this.width = this.cols * this.P + this.W;
    this.depth = this.rows * this.P + this.W;
    this.minX = this.ox + this.col0 * this.P; // the real edges of the (grown) city
    this.minZ = this.oz + this.row0 * this.P;
    this.maxX = this.minX + this.width;
    this.maxZ = this.minZ + this.depth;
    this.nI = 2 * this.cols + 1;
    this.nJ = 2 * this.rows + 1;
    this.districts = districtsCfg.districts;
    this.areas = districtsCfg.areas || [];
    this.areaTypes = districtsCfg.areaTypes || {};
    this.river = districtsCfg.river || null;
    /** @type {Array<object>} all pieces, index = j * nI + i */
    this.pieces = new Array(this.nI * this.nJ);
    this.build();
  }

  // ---- geometry of the piece grid
  // (i >> 1 floors and i & 1 is the odd test for negative indices too.)
  px(i) { return this.ox + (i >> 1) * this.P + (i & 1 ? this.W : 0); }
  pz(j) { return this.oz + (j >> 1) * this.P + (j & 1 ? this.W : 0); }
  pw(i) { return i & 1 ? this.P - this.W : this.W; }
  /** Metres of junction column c / row r (data units, fractions allowed). */
  jx(c) { return this.ox + c * this.P + this.W / 2; }
  jz(r) { return this.oz + r * this.P + this.W / 2; }

  /** Piece by (data) grid index, or null outside the city. */
  piece(i, j) {
    const a = i - this.i0, b = j - this.j0;
    if (a < 0 || b < 0 || a >= this.nI || b >= this.nJ) return null;
    return this.pieces[b * this.nI + a];
  }

  /** Is block (col, row) part of the first 14 x 16 city (the "anchor")? Old things stay as they were there. */
  inAnchor(c, r) { return c >= 0 && r >= 0 && c < this.anchor.cols && r < this.anchor.rows; }

  /** Is (col, row) a block of the city (data units)? */
  hasBlock(c, r) { return c >= this.col0 && c < this.col1 && r >= this.row0 && r < this.row1; }

  /** Piece under a world position, or null outside the city. */
  pieceAt(x, z) {
    const lx = x - this.minX;
    const lz = z - this.minZ;
    if (lx < 0 || lz < 0 || lx >= this.width || lz >= this.depth) return null;
    const c = Math.floor(lx / this.P);
    const r = Math.floor(lz / this.P);
    return this.piece(this.i0 + 2 * c + (lx - c * this.P >= this.W ? 1 : 0), this.j0 + 2 * r + (lz - r * this.P >= this.W ? 1 : 0));
  }

  /** Centre of the road crossing at grid col/row (data units; spawn points, places, posters...). */
  crossingCentre(col, row) {
    return { x: this.jx(col), z: this.jz(row) };
  }

  /** Ground height (0 on roads, kerb height on blocks/parks). */
  heightAt(x, z) {
    const p = this.pieceAt(x, z);
    return p && isRaised(p) ? this.kerb : 0;
  }

  districtAt(x, z) {
    const p = this.pieceAt(x, z);
    return p ? this.districts[p.district] : null;
  }

  // ---- generation
  districtIndexOfBlock(c, r) {
    const cc = Math.min(this.col1 - 1, Math.max(this.col0, c));
    const rr = Math.min(this.row1 - 1, Math.max(this.row0, r));
    for (let d = 0; d < this.districts.length; d++) {
      const t = this.districts[d].rect;
      if (cc >= t.col && cc < t.col + t.cols && rr >= t.row && rr < t.row + t.rows) return d;
    }
    return 0;
  }

  build() {
    const { col0, row0, col1, row1, nI, nJ, i0, j0 } = this;
    // 1) Which area (lake/park/plaza) owns each block, and which roads are bridges.
    const areaOf = new Map(); // "c,r" -> area
    const bridges = new Set(); // "i,j" of road pieces that stay roads
    for (const area of this.areas) {
      for (const t of area.rects) {
        for (let c = t.col; c < t.col + t.cols; c++) {
          for (let r = t.row; r < t.row + t.rows; r++) areaOf.set(`${c},${r}`, area);
        }
      }
      for (const [[c1, r1], [c2, r2]] of area.bridges || []) {
        if (c1 === c2) bridges.add(`${2 * c1 + 1},${2 * Math.max(r1, r2)}`);
        else bridges.add(`${2 * Math.max(c1, c2)},${2 * r1 + 1}`);
      }
    }
    const A = (c, r) => (c < col0 || r < row0 || c >= col1 || r >= row1 ? null : areaOf.get(`${c},${r}`) || null);

    // 2) Blocks and straight roads (i, j = data piece indices).
    for (let j = j0; j < j0 + nJ; j++) {
      for (let i = i0; i < i0 + nI; i++) {
        const c = i >> 1;
        const r = j >> 1;
        const oddI = i & 1;
        const oddJ = j & 1;
        let kind;
        let area = null;
        if (oddI && oddJ) {
          kind = KIND.BLOCK;
          area = A(c, r);
        } else if (oddI) {
          kind = KIND.ROAD_EW; // between block (c, r-1) and (c, r)
          const a = A(c, r - 1);
          if (a && a === A(c, r) && !bridges.has(`${i},${j}`)) area = a;
        } else if (oddJ) {
          kind = KIND.ROAD_NS; // between block (c-1, r) and (c, r)
          const a = A(c - 1, r);
          if (a && a === A(c, r) && !bridges.has(`${i},${j}`)) area = a;
        } else {
          kind = KIND.CROSSING;
        }
        if (area) kind = AREA_KIND[area.type] ?? kind;
        this.pieces[(j - j0) * nI + (i - i0)] = {
          i, j, kind, area,
          district: this.districtIndexOfBlock(oddI ? c : Math.min(c, col1 - 1), oddJ ? r : Math.min(r, row1 - 1)),
          x: this.px(i), z: this.pz(j), w: this.pw(i), d: this.pw(j),
          content: null,
        };
      }
    }
    // 3) A crossing joins an area only when all four roads around it did.
    for (let j = j0; j < j0 + nJ; j += 2) {
      for (let i = i0; i < i0 + nI; i += 2) {
        const around = [this.piece(i - 1, j), this.piece(i + 1, j), this.piece(i, j - 1), this.piece(i, j + 1)];
        const area = around[0]?.area;
        if (area && around.every((p) => p && p.area === area)) {
          const p = this.piece(i, j);
          p.area = area;
          p.kind = AREA_KIND[area.type];
        }
      }
    }
    // 4) Fill blocks with buildings, parks with trees. Each piece has its own seed.
    for (const p of this.pieces) {
      p.y = isRaised(p) ? this.kerb : 0;
      const rng = new Rng(hashInts(this.seed, p.i, p.j));
      const landmark = p.kind === KIND.BLOCK ? this.landmarkBlocks.get(`${p.i >> 1},${p.j >> 1}`) : null;
      if (landmark) {
        // A landmark plot: sidewalk, poles, wires and street trees stay; the inside is left
        // empty for the landmark builder (src/world/landmarks/).
        p.landmark = landmark.id;
        if (landmark.reserved) p.reserved = true; // Roadmap 3 C3: empty plot kept for C4
        p.content = generateLandmarkBlock(this, p, this.districts[p.district], rng, landmark.ground);
      } else if (p.kind === KIND.BLOCK) {
        p.content = generateBlock(this, p, this.districts[p.district], rng);
      } else if (p.kind === KIND.PARK || p.kind === KIND.PLAZA) {
        const type = this.areaTypes[p.area.type] || {};
        const density = type.treeDensity ?? 0;
        p.content = { buildings: [], patches: [], poles: [], wires: [], tanks: [], trees: [] };
        scatterTrees(p.content.trees, p.x + 1.5, p.z + 1.5, p.x + p.w - 1.5, p.z + p.d - 1.5, density, this.world.props.tree, rng);
        if (p.area.type === 'pond' && (p.i & 1) && (p.j & 1)) {
          // The pond: a rectangle `inset` metres inside the block (water.js draws it, groundMesher.js
          // the grass around + stone edge, world.js the collider). No trees in or right next to it.
          const k = p.area.inset ?? type.inset ?? 16;
          p.pond = { x0: p.x + k, z0: p.z + k, x1: p.x + p.w - k, z1: p.z + p.d - k };
          const q = p.pond, m = 2.5;
          p.content.trees = p.content.trees.filter((t) => t.x < q.x0 - m || t.x > q.x1 + m || t.z < q.z0 - m || t.z > q.z1 + m);
        }
      }
    }
  }
}
