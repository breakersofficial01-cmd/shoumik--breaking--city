// Step "dropoff": bring a carried item to a place and stand there `holdSec`. `onFoot: true` =
// he must step out of the vehicle to hand it over.
//   { "type": "dropoff", "place": "farmgate", "item": "books", "onFoot"?: true, "holdSec"?: 1.5 }
// If the item is somehow not carried (an old save), it counts as carried: never a dead end.
export default {
  type: 'dropoff',
  marker: 'target',
  update(ctx, dt) {
    const s = ctx.state;
    const here = ctx.at(ctx.step.radius ?? ctx.settings.radius?.dropoff ?? 4) && (!ctx.step.onFoot || s.onFoot) && s.speed <= (ctx.settings.slowSpeed ?? 4);
    if (!ctx.hold(dt, here)) return false;
    ctx.run.carried.delete(ctx.step.item);
    ctx.emit('toast:show', { key: 'mission.delivered', vars: { item: ctx.itemName } });
    return true;
  },
  objective: (ctx) => (ctx.step.onFoot && !ctx.state.onFoot && ctx.near(30)
    ? { key: 'mission.obj.stepOut', vars: { item: ctx.itemName } }
    : { key: 'mission.obj.dropoff', vars: { item: ctx.itemName, place: ctx.placeName } }),
};
