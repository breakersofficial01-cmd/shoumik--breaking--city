// Step "race": drive through `checkpoints` in order (each a place or at-spot). Only the next
// checkpoint has a ring. `rivals` (0–4) AI racers start next to him and drive the same
// checkpoints at `rivalSpeed` × their normal speed; a rival that reaches the last checkpoint first
// = failed ('lostRace'). Defaults: data/missions.json → settings.steps.race.
//   { "type": "race", "checkpoints": ["lalbagh-fort", "ahsan-manzil", "sadarghat"], "rivals": 2,
//     "rivalType"?: "rickshaw", "rivalSpeed"?: 0.9, "radius"?: 10, "timeLimit"?: 150 }
const D = (ctx) => ctx.settings.steps?.race || {};

export default {
  type: 'race',
  marker: 'target',
  driving: true,
  start(ctx) {
    const r = ctx.run;
    r.cp = 0;
    r.cps = ctx.step.checkpoints.map((cp) => ctx.resolve(cp));
    r.rivals = [];
    ctx.setTarget(r.cps[0]);
    const n = ctx.step.rivals ?? D(ctx).rivals ?? 0;
    if (!ctx.actors || n <= 0) return;
    const s = ctx.state;
    const type = ctx.step.rivalType || s.vehicleType || D(ctx).rivalType || 'sedan';
    const fx = Math.sin(s.heading || 0), fz = Math.cos(s.heading || 0);
    const gap = D(ctx).rivalGap ?? 5;
    for (let i = 0; i < n; i++) {
      // In a line behind him, every other one in the other lane (snapped to the road, so two
      // racers never start on the same spot and block each other).
      const back = gap * (i + 1);
      const pos = { x: s.x - fx * back, z: s.z - fz * back };
      const h = ctx.actors.spawnVehicle(type, pos, { heading: s.heading, rider: true, color: D(ctx).rivalColors?.[i], lane: i % 2 ? 'inner' : 'outer' });
      if (h == null) continue;
      ctx.actors.drive(h, r.cps.filter(Boolean), { cruise: ctx.step.rivalSpeed ?? D(ctx).rivalSpeed ?? 0.9 });
      r.rivals.push(h);
    }
  },
  update(ctx) {
    const r = ctx.run;
    for (const h of r.rivals) if (ctx.actors?.info(h)?.arrived) return { fail: 'lostRace' };
    const cp = r.cps[r.cp];
    if (!cp) { r.cp++; return r.cp >= r.cps.length; } // a spot that could not be placed is skipped
    const radius = ctx.step.radius ?? ctx.settings.radius?.driveTo ?? 9;
    if (!ctx.state.inVehicle || Math.hypot(ctx.state.x - cp.x, ctx.state.z - cp.z) > radius) return false;
    r.cp++;
    if (r.cp >= r.cps.length) return true;
    ctx.emit('toast:show', { key: 'mission.checkpoint', vars: { n: ctx.num(r.cp), total: ctx.num(r.cps.length) }, seconds: 1.5 });
    ctx.setTarget(r.cps[r.cp]);
    return false;
  },
  objective: (ctx) => (ctx.state.inVehicle
    ? { key: 'mission.obj.race', vars: { n: ctx.num(Math.min(ctx.run.cp + 1, ctx.run.cps.length)), total: ctx.num(ctx.run.cps.length) } }
    : { key: 'mission.obj.backInVehicle', vars: {} }),
};
