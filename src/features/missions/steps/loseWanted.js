// Step "loseWanted": get rid of every wanted star. `startStars` = the police come for him as
// the step begins (sent as wanted:set to the crime feature). Busted / wasted fail the mission
// (runner fail rules). Studying his way out (studyEscape) also counts: study comes first.
//   { "type": "loseWanted", "startStars"?: 2, "timeLimit"?: 180 }
// Stars from wanted:set (or from the save, after a reload) may arrive a moment later; none seen
// after this many seconds = nothing to lose (e.g. the crime feature is switched off).
const GRACE_SEC = 2;

export default {
  type: 'loseWanted',
  marker: null,
  start(ctx) {
    // Only when starting fresh: after a reload or a retry the chase is already running (or over).
    if (ctx.step.startStars && !ctx.resumed && ctx.state.stars < ctx.step.startStars) ctx.emit('wanted:set', { stars: ctx.step.startStars });
    ctx.run.sawStars = ctx.state.stars > 0;
  },
  update(ctx) {
    if (ctx.state.stars > 0) ctx.run.sawStars = true;
    if (!ctx.run.sawStars) return ctx.run.stepTime >= GRACE_SEC;
    return ctx.state.stars === 0;
  },
  objective: (ctx) => ({ key: 'mission.obj.loseWanted', vars: { stars: ctx.num(Math.max(1, ctx.state.stars)) } }),
};
