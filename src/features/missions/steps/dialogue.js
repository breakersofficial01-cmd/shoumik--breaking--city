// Step "dialogue" (Roadmap 4 M3): subtitles only — no camera change, no bars — for short talk
// while the player keeps playing. Lines are timed (or `tap: true` = until tapped). With
// "wait": false the step is done at once and the lines keep running over the next step
// ("Drive to Farmgate!" while the talk goes on). Played by the director (ctx.cutscene).
//   { "type": "dialogue", "lines": [ { "speaker": { "bn": …, "en": … }, "text": { "bn": …, "en": … },
//     "sec"?: 3, "tap"?: false } ], "wait"?: true }
export default {
  type: 'dialogue',
  marker: 'none',
  start(ctx) {
    ctx.run.scene = ctx.cutscene ? ctx.cutscene.say(ctx.step, { instant: ctx.resumed }) : null;
  },
  update(ctx) {
    if (ctx.step.wait === false) return true;
    return !ctx.cutscene || ctx.cutscene.isDone(ctx.run.scene);
  },
  objective: () => ({ key: 'mission.obj.dialogue', vars: {} }),
};
