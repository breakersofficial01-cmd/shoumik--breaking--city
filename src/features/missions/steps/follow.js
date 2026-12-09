// Step "follow": a `vehicle` leaves the place for `to`; tail it. Farther than `maxDistance` m for
// `lostSec` s = failed ('lost'); closer than `minDistance` m for `spottedSec` s = he sees you
// ('spotted'); it wrecked = failed ('destroyed'). Done when it arrives with you still in range.
// Defaults: settings.steps.follow.
//   { "type": "follow", "place": "karwan-bazar", "to": "hatirjheel", "vehicle": "microbus" }
const D = (ctx) => ctx.settings.steps?.follow || {};
const num = (ctx, k, d) => ctx.step[k] ?? D(ctx)[k] ?? d;

function spawn(ctx) {
  const r = ctx.run;
  const pos = ctx.resolve(ctx.step);
  const to = ctx.resolve(ctx.step.to);
  if (!ctx.actors || !pos || !to) return;
  r.h = ctx.actors.spawnVehicle(ctx.step.vehicle || D(ctx).vehicle || 'microbus', pos, { rider: true, color: ctx.step.color });
  if (r.h != null) ctx.actors.drive(r.h, [to], { cruise: num(ctx, 'cruise', 0.8) });
}

export default {
  type: 'follow',
  marker: 'target',
  driving: true,
  start(ctx) {
    Object.assign(ctx.run, { h: null, lost: 0, spotted: 0 });
    spawn(ctx);
  },
  update(ctx, dt) {
    const r = ctx.run;
    if (r.h == null) { if (r.stepTime > 1) spawn(ctx); return r.stepTime > (D(ctx).giveUpSec ?? 6); }
    const t = ctx.actors.info(r.h);
    if (!t || !t.ok) return { fail: 'destroyed' };
    ctx.setTarget(t, true);
    const d = Math.hypot(ctx.state.x - t.x, ctx.state.z - t.z);
    const max = num(ctx, 'maxDistance', 90);
    r.lost = d > max ? r.lost + dt : 0;
    if (r.lost >= num(ctx, 'lostSec', 8)) return { fail: 'lost' };
    r.spotted = d < num(ctx, 'minDistance', 10) ? r.spotted + dt : 0;
    if (r.spotted >= num(ctx, 'spottedSec', 3)) return { fail: 'spotted' };
    return !!t.arrived && d <= max;
  },
  objective: (ctx) => {
    const name = ctx.step.targetName ? ctx.pick(ctx.step.targetName) : ctx.vehicleName(ctx.step.vehicle || 'microbus');
    const key = ctx.run.lost > 0 ? 'mission.obj.followFar' : ctx.run.spotted > 0 ? 'mission.obj.followClose' : 'mission.obj.follow';
    return { key, vars: { target: name, place: ctx.nameOf(ctx.step.to) } };
  },
};
