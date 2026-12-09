// Step "photo": stand on foot in the ring at the place, face the `subject` (a place id — its
// landmark) within `angle` degrees, and press the photo button (📷 on the objective line, P on a
// keyboard). Defaults: settings.steps.photo.
//   { "type": "photo", "place": "shahbag", "corner": "SE", "subject": "curzon-hall", "angle"?: 35 }
const D = (ctx) => ctx.settings.steps?.photo || {};

function facing(ctx) {
  const s = ctx.state;
  const sub = ctx.subjectPos(); // the subject's landmark (index.js), else its junction
  if (!sub) return false;
  const dx = sub.x - s.x, dz = sub.z - s.z;
  const want = Math.atan2(dx, dz); // heading 0 faces +z (docs/HANDOFF.md §4)
  const diff = Math.abs(Math.atan2(Math.sin(want - (s.heading || 0)), Math.cos(want - (s.heading || 0))));
  return diff <= ((ctx.step.angle ?? D(ctx).angle ?? 35) * Math.PI) / 180;
}

export default {
  type: 'photo',
  marker: 'target',
  action: 'photo', // index.js shows the 📷 button on the objective line during this step
  update(ctx) {
    const here = ctx.state.onFoot && ctx.at(ctx.step.radius ?? ctx.settings.radius?.goto ?? 4.5);
    ctx.run.here = here;
    ctx.run.facing = here && facing(ctx);
    if (!(here && ctx.run.facing && ctx.state.photo)) return false;
    ctx.emit('toast:show', { key: 'mission.photoTaken', vars: { subject: ctx.subjectName } });
    return true;
  },
  objective: (ctx) => {
    if (!ctx.run.here) return { key: 'mission.obj.goto', vars: { place: ctx.placeName } };
    if (!ctx.run.facing) return { key: 'mission.obj.photoFace', vars: { subject: ctx.subjectName } };
    return { key: 'mission.obj.photoShoot', vars: { subject: ctx.subjectName } };
  },
};
