// Roadmap 3 C2: where a travel counter stands. Counters (data/travel.json → counters) are
// attached to things other features already build, so the same data works in every city:
//
//   airportTicket { field }      next to the passenger-flight ring (game.airport, built when near)
//   railStation   { station }    on a railway platform (game.railway)
//   launchGhat    { ghat }       on the river bank by a launch ghat (game.ferry)
//   heliRoof      { tower }      on the roof deck of a helipad tower (game.helicopters)
//   highway       { highway, at } on a highway of the terrain (world.terrain.field.highways)
//
// resolveAnchor(game, counter) -> { x, y, z, heading, deck } or null when it is not there (yet).
// heading: 0 = facing south (+z), like the rest of the game. counter.offset = [sideways, forward]
// metres in that frame (sideways = east when facing south).

/** Point along a polyline of [x, z] points, `at` = 0..1 of its length. Heading points back to pts[0]. */
export function alongPolyline(pts, at) {
  const lens = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lens.push(l);
    total += l;
  }
  let d = Math.max(0, Math.min(1, at)) * total;
  for (let i = 1; i < pts.length; i++) {
    const l = lens[i - 1];
    if (d <= l || i === pts.length - 1) {
      const k = l > 0 ? Math.min(1, d / l) : 0;
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      // Facing from b back to a = towards the city end of the road.
      return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, heading: Math.atan2(ax - bx, az - bz), total };
    }
    d -= l;
  }
  return null;
}

/** Move a pose by [sideways, forward] metres in its own frame. */
export function withOffset(p, offset = [0, 0]) {
  const [side, fwd] = offset;
  const s = Math.sin(p.heading), c = Math.cos(p.heading);
  // forward = (sin h, cos h); sideways = (cos h, -sin h)
  return { ...p, x: p.x + s * fwd + c * side, z: p.z + c * fwd - s * side };
}

/** @returns {{x:number,y:number,z:number,heading:number,deck:object|null}|null} */
export function resolveAnchor(game, counter) {
  const a = counter.anchor || {};
  const ground = (p) => ({ ...p, y: game.world.heightAt(p.x, p.z), deck: null });
  let p = null;
  if (a.type === 'airportTicket') {
    const t = game.airport?.ticket(a.field);
    if (t) p = ground({ x: t.x, z: t.z, heading: 0 });
  } else if (a.type === 'railStation') {
    const st = (game.railway?.rides || []).flatMap((r) => r.stations).find((s) => s.id === a.station);
    if (st) {
      const pf = st.platform();
      p = { x: pf.x, y: pf.y, z: pf.z, heading: pf.heading, deck: null };
    }
  } else if (a.type === 'launchGhat') {
    const gh = (game.ferry?.ghats || []).find((g) => g.id === a.ghat);
    const foot = gh?.feet?.[0];
    if (foot) p = ground({ x: foot.x, z: foot.z, heading: foot.heading || 0 });
  } else if (a.type === 'heliRoof') {
    const tw = (game.helicopters?.towers || []).find((t) => t.id === a.tower);
    if (tw) p = { x: tw.liftRoof.x, y: tw.roofY, z: tw.liftRoof.z, heading: tw.liftRoof.heading, deck: tw.deck };
  } else if (a.type === 'highway') {
    const hw = (game.world.terrain?.field?.highways || []).find((h) => h.id === a.highway);
    const at = hw ? alongPolyline(hw.pts, a.at ?? 0.5) : null;
    if (at) p = ground({ x: at.x, z: at.z, heading: at.heading });
  }
  if (!p) return null;
  const o = withOffset(p, counter.offset);
  // Ground anchors follow the ground at the offset spot; platforms and roofs keep their height.
  if (!p.deck && a.type !== 'railStation') o.y = game.world.heightAt(o.x, o.z);
  return o;
}
