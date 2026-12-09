// Step "pickup": stand at a place for `holdSec` (on foot, or in a vehicle moving slower than
// settings.slowSpeed) to collect an item. The item is carried until a dropoff step uses it.
//   { "type": "pickup", "place": "nilkhet", "item": "books", "itemName": { "bn": "…", "en": "…" }, "holdSec"?: 1.5 }
export default {
  type: 'pickup',
  marker: 'target',
  update(ctx, dt) {
    const s = ctx.state;
    const here = ctx.at(ctx.step.radius ?? ctx.settings.radius?.pickup ?? 4) && (!ctx.step.onFoot || s.onFoot) && s.speed <= (ctx.settings.slowSpeed ?? 4);
    if (!ctx.hold(dt, here)) return false;
    ctx.run.carried.add(ctx.step.item);
    ctx.emit('toast:show', { key: 'mission.picked', vars: { item: ctx.itemName } });
    return true;
  },
  objective: (ctx) => ({ key: 'mission.obj.pickup', vars: { item: ctx.itemName, place: ctx.placeName } }),
};
