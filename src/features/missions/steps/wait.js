// Step "wait": let `seconds` pass. With a place, he has to stay inside its radius (leaving
// starts the count again) — "lie low here", "wait for the shop to open".
//   { "type": "wait", "seconds": 3, "place"?: "hatirjheel", "radius"?: 12, "text"?: { … } }
export default {
  type: 'wait',
  marker: 'target',
  update(ctx, dt) {
    const inside = !ctx.step.place && !ctx.step.at ? true : ctx.at(ctx.step.radius ?? ctx.settings.radius?.goto ?? 4.5);
    ctx.run.waited = inside ? (ctx.run.waited || 0) + dt : 0;
    return ctx.run.waited >= ctx.step.seconds;
  },
  objective: (ctx) => ({ key: 'mission.obj.wait', vars: { seconds: ctx.num(Math.max(0, Math.ceil(ctx.step.seconds - (ctx.run.waited || 0)))) } }),
};
