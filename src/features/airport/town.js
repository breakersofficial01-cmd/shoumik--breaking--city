// Sonali Town airstrip (Roadmap 2 S10): the far stop of the passenger flight, in the north-west
// desert at the foot of the hills. Built in code when Shoumik comes near (data/streaming.json →
// areas 'town'). Used only by the airport feature. Numbers: data/airport.json → town.
//
//   an asphalt strip with markings and lights, a small apron, the airstrip shed (terminal) with its
//   name board, one street of colourful houses and shops, a blue water tank on legs, a windsock,
//   street lamps; Sonali Town Road comes in from the city's north-west corner.

import { FACADE } from '../../assets/proceduralTextures.js';
import { runway, windsock, lampRow } from './runway.js';
import { nameBoard } from './boards.js';

export async function buildTown(site, T, name) {
  const k = site.k;
  const pad = site.frame.pad;
  const hz = (pad.z1 - pad.z0) / 2;
  const Ap = T.apron;
  k.ground(Ap.x0, Ap.z0, Ap.x1, Ap.z1, Ap.color, 0.05);
  runway(k, T.runway);
  for (const s of T.stands) k.ground(s.x - 24, s.z - 0.2, s.x + 18, s.z + 0.2, Ap.line, 0.09);
  for (const p of T.parking) k.ground(p.x - 6, p.z - 6, p.x + 6, p.z + 6, '#8a857a', 0.07);

  // The shed (terminal): a low building, gable roof, glass front towards the street, glowing door.
  const S = T.shed;
  const mid = (S.x0 + S.x1) / 2;
  k.box(S.x0, 0, S.z0, S.x1, S.height, S.z1, S.color, { faces: 'new', tile: FACADE.PLAIN });
  k.facade(S.x0, S.z1, S.x1, S.z1, 0, S.height, S.glass, FACADE.GLASS, 1, 3.2);
  k.gable(S.x0 - 0.8, S.z0 - 0.8, S.x1 + 0.8, S.z1 + 0.8, S.height, 2.2, S.roof, 'x', S.color);
  k.box(mid - 2, 0.1, S.z1, mid + 2, 3, S.z1 + 0.08, '#9fe8ff', { glow: true, faces: 's' });
  site.solid(S.x0, S.z0, S.x1, S.z1, S.height + 2.2);
  await nameBoard(site, name, { width: 26, height: 3, bg: '#7a2a1e', ink: '#fff6dc', line: '#ffd23a', at: [mid, S.height + 0.2, S.z1 + 1.4], facing: 0 });
  k.box(mid - 13, S.height - 1.4, S.z1 + 1.2, mid - 12.7, S.height + 1.7, S.z1 + 1.5, '#4a3a30', { flat: true });
  k.box(mid + 12.7, S.height - 1.4, S.z1 + 1.2, mid + 13, S.height + 1.7, S.z1 + 1.5, '#4a3a30', { flat: true });

  // Street + the road out to the south edge (Sonali Town Road).
  const St = T.street;
  k.ground(St.x0, St.z - St.width / 2, St.x1, St.z + St.width / 2, St.color, 0.07);
  k.ground(St.toX - St.width / 2, St.z, St.toX + St.width / 2, hz + 2, St.color, 0.07);
  k.ground(-170, S.z1, -155, St.z - St.width / 2, '#a89f8c', 0.06); // path from the shed to the street

  // Houses: a box with windows, a parapet, a roof tank or two, an awning shop front for the low ones.
  for (const [x0, z0, x1, z1, h, color] of T.houses) {
    const floors = Math.max(1, Math.round(h / 3));
    k.box(x0, 0, z0, x1, h, z1, color, { tile: floors > 1 ? FACADE.RESIDENTIAL : FACADE.SHUTTER, floors, top: '#b9b2a2' });
    k.box(x0, h, z0, x1, h + 0.6, z1, color, { flat: true, faces: 'nsew' });
    if (h > 7) k.prism(x0 + 2.2, z0 + 2.2, h, h + 1.4, 0.7, 0.7, 8, '#2f2f33', { cap: true });
    const front = z0 > St.z ? z0 : z1;          // the side towards the street
    const dir = z0 > St.z ? -1 : 1;
    k.box(x0 + 0.5, 2.6, Math.min(front, front + dir * 1.6), x1 - 0.5, 2.8, Math.max(front, front + dir * 1.6), '#d0563a', { flat: true, faces: 'nsewtb' });
    site.solid(x0, z0, x1, z1, h + 1.4);
  }

  // Water tank on legs.
  const W = T.tank;
  for (const [ox, oz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.prism(W.x + ox * W.r * 0.7, W.z + oz * W.r * 0.7, 0, W.height, 0.2, 0.2, 4, W.legs);
  k.prism(W.x, W.z, W.height, W.height + 3.6, W.r, W.r, 12, W.color, { cap: true });
  site.solid(W.x - W.r, W.z - W.r, W.x + W.r, W.z + W.r, W.height + 3.6);

  windsock(site, T.windsock);
  const L = T.lamps, pts = [];
  for (let x = St.x0 + 10; x < St.x1; x += L.every) pts.push([x, St.z - St.width / 2 - 1.2]);
  lampRow(site, pts, L);
}
