// Step "driveTo": reach a place IN a vehicle (driver or passenger). On foot the objective asks
// him to get back in a vehicle; the ring is bigger so a car can hit it.
//   { "type": "driveTo", "place": "<place id>", "radius"?: 9, "timeLimit"?: 150 }
export default {
  type: 'driveTo',
  marker: 'target',
  driving: true,
  update: (ctx) => ctx.state.inVehicle && ctx.at(ctx.step.radius ?? ctx.settings.radius?.driveTo ?? 9),
  objective: (ctx) => (ctx.state.inVehicle ? { key: 'mission.obj.driveTo', vars: { place: ctx.placeName } } : { key: 'mission.obj.backInVehicle', vars: {} }),
};
