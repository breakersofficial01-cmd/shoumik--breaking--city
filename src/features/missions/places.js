// Where a mission spot is in the world (Roadmap 4 M1).
// A spot = { place: <id from places.json> | at: [col, row], corner?: 'NE'|'NW'|'SE'|'SW' }.
// Places are road junctions (data/places.json col/row). The marker stands on the sidewalk
// corner `corner` (settings.defaultCorner when missing), cornerOffset metres past the road edge;
// a corner that is water or inside a wall is skipped and the next one tried.
// `at` = fractional junction units, used as-is (no corner).

import { KIND } from '../../world/layout.js';

const CORNERS = { NE: [1, -1], NW: [-1, -1], SE: [1, 1], SW: [-1, 1] };

/** @returns {{ x:number, z:number } | null} */
export function spotPosition(world, spot, settings) {
  const L = world?.layout;
  if (!L || !spot) return null;
  if (spot.at && !spot.place) return { x: L.jx(spot.at[0]), z: L.jz(spot.at[1]) };
  if (!Number.isFinite(spot.col) || !Number.isFinite(spot.row)) return null;
  const c = L.crossingCentre(spot.col, spot.row);
  const off = L.W / 2 + (settings.cornerOffset ?? 2.2);
  const first = spot.corner || settings.defaultCorner || 'SE';
  for (const k of [first, ...Object.keys(CORNERS).filter((n) => n !== first)]) {
    const [sx, sz] = CORNERS[k];
    const x = c.x + sx * off;
    const z = c.z + sz * off;
    const piece = L.pieceAt(x, z);
    if (!piece || piece.kind === KIND.WATER) continue;
    if (world.collision?.isBlocked?.(x, z, 0.6)) continue;
    return { x, z };
  }
  return { x: c.x, z: c.z }; // every corner blocked: the junction itself
}
