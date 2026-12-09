// Step "eliminate" (the "takedown" template): `targets` gang vehicles (`vehicle`, `color`) cruise
// slowly around the place; wreck them all (shoot, ram, molotov). An attack step: the validator
// never lets its place / `target` be a mosque or a real institution. Gang members are adults
// (CLAUDE.md). Defaults: settings.steps.eliminate.
//   { "type": "eliminate", "place": "karwan-bazar", "targets": 1, "vehicle": "suv", "color": "#1a1a1a",
//     "targetName": { "bn": "নকল গাইড বইয়ের গ্যাং", "en": "fake guide-book gang" } }
const D = (ctx) => ctx.settings.steps?.eliminate || {};

function spawn(ctx) {
  const r = ctx.run;
  const pos = ctx.resolve(ctx.step);
  if (!ctx.actors || !pos) return;
  const n = ctx.step.targets ?? D(ctx).targets ?? 1;
  const gap = D(ctx).gap ?? 9;
  for (let i = r.hs.length; i < n; i++) {
    const h = ctx.actors.spawnVehicle(ctx.step.vehicle || D(ctx).vehicle || 'suv', { x: pos.x + (i % 2 ? gap : -gap) * Math.ceil(i / 2), z: pos.z }, { rider: true, color: ctx.step.color || D(ctx).color });
    if (h == null) break;
    ctx.actors.wander(h, { cruise: D(ctx).cruise ?? 0.6 });
    r.hs.push(h);
  }
}

export default {
  type: 'eliminate',
  marker: 'target',
  start(ctx) {
    ctx.run.hs = [];
    spawn(ctx);
  },
  update(ctx) {
    const r = ctx.run;
    const want = ctx.step.targets ?? D(ctx).targets ?? 1;
    if (r.hs.length < want && r.stepTime > 1) spawn(ctx);
    if (r.hs.length === 0) return r.stepTime > (D(ctx).giveUpSec ?? 6); // no room for them: skip
    const alive = r.hs.map((h) => ctx.actors.info(h)).filter((t) => t && t.ok);
    r.left = alive.length;
    if (!alive.length) return true;
    let best = alive[0];
    for (const t of alive) if (Math.hypot(t.x - ctx.state.x, t.z - ctx.state.z) < Math.hypot(best.x - ctx.state.x, best.z - ctx.state.z)) best = t;
    ctx.setTarget(best, true);
    return false;
  },
  objective: (ctx) => ({ key: 'mission.obj.eliminate', vars: { n: ctx.num(ctx.run.left ?? ctx.step.targets ?? 1), target: ctx.step.targetName ? ctx.pick(ctx.step.targetName) : ctx.vehicleName(ctx.step.vehicle || 'suv') } }),
};
