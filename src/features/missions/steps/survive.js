// Step "survive": stay alive and free for `seconds`. `startStars` = the police come for him as
// the step begins. Busted / wasted fail the mission (runner fail rules).
//   { "type": "survive", "seconds": 60, "startStars"?: 3 }
export default {
  type: 'survive',
  marker: null,
  liveText: true, // the countdown is always shown, even when the row has its own text
  start(ctx) {
    if (ctx.step.startStars && !ctx.resumed && ctx.state.stars < ctx.step.startStars) ctx.emit('wanted:set', { stars: ctx.step.startStars });
  },
  update: (ctx) => ctx.run.stepTime >= ctx.step.seconds,
  objective: (ctx) => ({ key: 'mission.obj.survive', vars: { seconds: ctx.num(Math.max(0, Math.ceil(ctx.step.seconds - ctx.run.stepTime))), stars: ctx.num(Math.max(1, ctx.state.stars)) } }),
};
