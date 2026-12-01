// Obstacle heights for flying (Roadmap 2 S9; shared by helicopters and planes since S10).
// The game's collision world is flat (2D boxes), so a helicopter needs to know how TALL things
// are. makeTop(...) returns top(x, z) = the height of the highest solid thing at that point:
//   - the ground (world.heightAt: roads, kerbs, ramps, countryside hills)
//   - city buildings: their real roof (piece height + building height + roofExtra for stair rooms
//     and water tanks)
//   - helipad towers: their roof deck (exact)
//   - any other landmark building: data/helicopters.json → obstacles.landmark
//   - trees, poles, lamps, MRT pillars (anything else solid in the city): obstacles.prop
//   - Roadmap 2 S10: world.skyBoxes (airport buildings, hangars, the fence, Sonali Town): their top
// Lakes and the rest of the countryside outside the city only have the ground.

import { KIND } from '../../world/layout.js';

/**
 * @param {object} world   game.world
 * @param {object} O       data/helicopters.json → obstacles
 * @param {Array<{x0,z0,x1,z1,roofY}>} towers  helipad tower footprints (world metres)
 */
export function makeTop(world, O, towers) {
  const L = world.layout;
  return function top(x, z) {
    const ground = world.heightAt(x, z);
    for (const g of world.skyBoxes) {
      if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) continue;
      let h = ground;
      for (const b of g.boxes) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y > h) h = b.y;
      if (h > ground) return h;
    }
    const p = L.pieceAt(x, z);
    if (!p || p.kind === KIND.WATER) return ground;
    for (const t of towers) if (x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1) return t.roofY;
    let h = ground;
    const bs = p.content?.buildings;
    if (bs) {
      for (const b of bs) {
        if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) h = Math.max(h, p.y + b.h + O.roofExtra);
      }
      if (h > ground) return h;
    }
    if (p.pond && x >= p.pond.x0 && x <= p.pond.x1 && z >= p.pond.z0 && z <= p.pond.z1) return ground;
    if (world.collision.isBlocked(x, z, 0.05)) return ground + (p.landmark ? O.landmark : O.prop);
    return h;
  };
}
