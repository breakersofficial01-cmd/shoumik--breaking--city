// Step "enterVehicle": sit in the driver's seat of a vehicle (any, or one of `vehicleTypes`).
//   { "type": "enterVehicle", "vehicleTypes"?: ["cng", "sedan"], "timeLimit"?: 60 }
// Already driving a fitting vehicle when the step begins = done at once.
export default {
  type: 'enterVehicle',
  marker: null,
  update(ctx) {
    const s = ctx.state;
    if (!s.inVehicle || !s.driver) return false;
    const want = ctx.step.vehicleTypes;
    return !want || want.includes(s.vehicleType);
  },
  objective: (ctx) => (ctx.step.vehicleTypes ? { key: 'mission.obj.enterVehicleType', vars: { vehicle: ctx.vehicleNames } } : { key: 'mission.obj.enterVehicle', vars: {} }),
};
