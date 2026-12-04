// Which ordinary city buildings are near a point (2026-12-04). Used only by the buildingFire
// feature. Buildings are the boxes the city generator made for every block piece
// (world.layout.pieceAt(x, z).content.buildings: { x0, z0, x1, z1, h } in world metres, standing
// on piece.y). Landmarks (Shaheed Minar, the villa, helipad towers…) are not in that list, so
// they never burn.

/** Distance from (x, z) to the building's rectangle (0 inside). */
export function rectDistance(b, x, z) {
  const dx = Math.max(b.x0 - x, 0, x - b.x1);
  const dz = Math.max(b.z0 - z, 0, z - b.z1);
  return Math.hypot(dx, dz);
}

/**
 * Every building whose walls are within `reach` metres of (x, z), nearest first.
 * @returns {Array<{ b: object, piece: object, d: number }>}
 */
export function buildingsNear(world, x, z, reach) {
  const L = world.layout;
  const seen = new Set();
  const out = [];
  // The pieces under the point and around it (a 3×3 sample `reach` apart is enough).
  const step = Math.max(reach, 1);
  for (const ox of [-step, 0, step]) {
    for (const oz of [-step, 0, step]) {
      const p = L.pieceAt(x + ox, z + oz);
      if (!p || seen.has(p)) continue;
      seen.add(p);
      for (const b of p.content?.buildings || []) {
        const d = rectDistance(b, x, z);
        if (d <= reach) out.push({ b, piece: p, d });
      }
    }
  }
  out.sort((a, c) => a.d - c.d);
  return out;
}
