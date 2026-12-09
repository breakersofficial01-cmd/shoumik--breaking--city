// Step "goto": reach a place, on foot or in any vehicle.
//   { "type": "goto", "place": "<place id>", "corner"?: "NE", "radius"?: 4.5, "timeLimit"?: 60 }
export default {
  type: 'goto',
  marker: 'target',
  update: (ctx) => ctx.at(ctx.step.radius ?? ctx.settings.radius?.goto ?? 4.5),
  objective: (ctx) => ({ key: 'mission.obj.goto', vars: { place: ctx.placeName } }),
};
