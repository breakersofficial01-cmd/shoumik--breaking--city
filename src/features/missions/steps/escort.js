// Step "escort" (also the taxi / rickshaw "fare" template): a `passenger` (people archetype from
// data/pedestrians.json) waits at the place. Stop next to him in a vehicle (he gets in), then
// drive him to `to` and stop. With `maxDamage`, the vehicle losing more health than that = failed
// ('hurt'); the vehicle wrecked = failed ('destroyed'). Defaults: settings.steps.escort.
//   { "type": "escort", "place": "gulshan", "to": "bengali-heritage", "passenger": "genz_jacket",
//     "passengerName": { "bn": "ফুড ভ্লগার", "en": "food vlogger" }, "maxDamage"?: 300 }
const D = (ctx) => ctx.settings.steps?.escort || {};

export default {
  type: 'escort',
  marker: 'target',
  driving: true,
  start(ctx) {
    const r = ctx.run;
    r.phase = 'pickup';
    r.health0 = null;
    const pos = ctx.resolve(ctx.step);
    r.person = pos && ctx.actors ? ctx.actors.spawnPerson(pos, ctx.step.passenger || D(ctx).passenger || 'office_man') : null;
  },
  update(ctx, dt) {
    const r = ctx.run;
    const s = ctx.state;
    const slow = s.speed <= (ctx.settings.slowSpeed ?? 4);
    const radius = ctx.step.radius ?? ctx.settings.radius?.driveTo ?? 9;
    if (r.phase === 'pickup') {
      if (!(s.inVehicle && s.driver && slow && ctx.at(radius))) { r.holdTime = 0; return false; }
      if (!ctx.hold(dt, true)) return false;
      if (r.person != null) ctx.actors?.removePerson(r.person);
      r.person = null;
      r.phase = 'ride';
      r.health0 = s.health;
      ctx.emit('toast:show', { key: 'mission.boarded', vars: { name: ctx.passengerName } });
      ctx.setTarget(ctx.resolve(ctx.step.to));
      return false;
    }
    // Riding: the vehicle he is in must survive the trip.
    if (s.inVehicle && s.vehicleOk === false) return { fail: 'destroyed' };
    const max = ctx.step.maxDamage;
    if (max != null && s.inVehicle && r.health0 != null && Number.isFinite(s.health) && r.health0 - s.health > max) return { fail: 'hurt' };
    const to = ctx.resolve(ctx.step.to);
    return !!to && s.inVehicle && slow && Math.hypot(s.x - to.x, s.z - to.z) <= radius;
  },
  objective: (ctx) => {
    const name = ctx.passengerName;
    if (ctx.run.phase === 'pickup') return { key: ctx.state.inVehicle ? 'mission.obj.escortPick' : 'mission.obj.enterVehicle', vars: { name, place: ctx.placeName } };
    if (!ctx.state.inVehicle) return { key: 'mission.obj.backInVehicle', vars: {} };
    return { key: 'mission.obj.escortDrop', vars: { name, place: ctx.nameOf(ctx.step.to) } };
  },
};
