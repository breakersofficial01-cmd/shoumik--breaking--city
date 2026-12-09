// Step "chase": a `vehicle` (a phone snatcher's motorbike…) appears at the place and runs away
// at `flee` × its normal speed. Stay within `catchDistance` m of it, in a vehicle, for `catchSec`
// seconds in total — or wreck it — to catch it. Farther than `escapeDistance` m for `escapeSec`
// seconds = failed ('escaped'). An attack step: never at a real institution (validator guard).
// Defaults: settings.steps.chase.
//   { "type": "chase", "place": "shahbag", "vehicle": "motorbike", "targetName": { "bn": "ছিনতাইকারী", "en": "snatcher" } }
const D = (ctx) => ctx.settings.steps?.chase || {};
const num = (ctx, k, d) => ctx.step[k] ?? D(ctx)[k] ?? d;

function spawn(ctx) {
  const r = ctx.run;
  const pos = ctx.resolve(ctx.step);
  if (!ctx.actors || !pos) return;
  r.h = ctx.actors.spawnVehicle(ctx.step.vehicle || D(ctx).vehicle || 'motorbike', pos, { rider: true, color: ctx.step.color });
  if (r.h != null) ctx.actors.wander(r.h, { cruise: num(ctx, 'flee', 1.3) });
}

export default {
  type: 'chase',
  marker: 'target',
  driving: true,
  start(ctx) {
    Object.assign(ctx.run, { h: null, close: 0, far: 0 });
    spawn(ctx);
  },
  update(ctx, dt) {
    const r = ctx.run;
    if (r.h == null) { if (r.stepTime > 1) spawn(ctx); return r.stepTime > (D(ctx).giveUpSec ?? 6); } // no room for it: skip
    const t = ctx.actors.info(r.h);
    if (!t || !t.ok) return true; // wrecked = caught
    ctx.setTarget(t, true);
    const d = Math.hypot(ctx.state.x - t.x, ctx.state.z - t.z);
    if (d <= num(ctx, 'catchDistance', 8) && ctx.state.inVehicle) r.close += dt;
    if (r.close >= num(ctx, 'catchSec', 3)) return true;
    r.far = d > num(ctx, 'escapeDistance', 220) ? r.far + dt : 0;
    if (r.far >= num(ctx, 'escapeSec', 8)) return { fail: 'escaped' };
    return false;
  },
  objective: (ctx) => {
    const name = ctx.step.targetName ? ctx.pick(ctx.step.targetName) : ctx.vehicleName(ctx.step.vehicle || 'motorbike');
    if (ctx.run.far > 0) return { key: 'mission.obj.chaseFar', vars: { target: name } };
    return { key: ctx.run.close > 0 ? 'mission.obj.chaseClose' : 'mission.obj.chase', vars: { target: name } };
  },
};
