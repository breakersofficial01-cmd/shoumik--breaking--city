// Step "cutscene" (Roadmap 4 M3): an in-engine scene — letterbox bars, camera shots, Bangla
// subtitles, Skip button; the HUD and controls are hidden and Shoumik can't move. Everything is
// data; the director (src/features/missions/cutscene.js, ctx.cutscene) plays it. The step is
// done when the scene ends or is skipped. After a reload in the middle of a scene the mission goes
// on AFTER it: everything is put where the scene ends (instant), nothing is replayed.
// Mission and step clocks and the mission-area rule stop while a scene plays (runner.js: cinematic).
//   { "type": "cutscene", "place"?: "tsc", "actors": [ … ], "shots": [ … ], "end"?: { … },
//     "skippable"?: true }      — full format: src/content/cutsceneValidator.js
export default {
  type: 'cutscene',
  marker: 'none',
  cinematic: true,
  start(ctx) {
    ctx.run.scene = ctx.cutscene ? ctx.cutscene.play(ctx.step, { instant: ctx.resumed }) : null;
  },
  update(ctx) {
    return !ctx.cutscene || ctx.cutscene.isDone(ctx.run.scene);
  },
  objective: () => ({ key: 'mission.obj.cutscene', vars: {} }),
};
