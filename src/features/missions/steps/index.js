// Mission step types (Roadmap 4). One file per step type; this list is what the runner and the
// validator (src/content/missionValidator.js) accept. M2 adds race, chase, follow, escort,
// eliminate, survive, photo; M3 cutscene + dialogue.
//
// A step module is a plain object (no three.js, no DOM, so tools/missions-check.js can run it
// in Node):
//   type          the id used in data/missions.json → steps[].type
//   marker        'target' when the step shows a ring + map pin at its place (else none)
//   start(ctx)    optional, once when the step begins (or resumes after a reload / retry)
//   update(ctx, dt) → true when the step is done
//   objective(ctx) → { key, vars } — the objective line (data/strings.json → mission.obj.*);
//                  a step's own `text` { en, bn } in the data wins over it
//
// ctx (made by runner.js) = { step, run, state, settings, emit, at(radius), hold(dt, ok) }
//   state = { x, z, onFoot, inVehicle, driver, vehicleType, speed, stars } this frame
//   run   = the live mission: { carried: Set, stepTime, holdTime, … }

import goto from './goto.js';
import enterVehicle from './enterVehicle.js';
import driveTo from './driveTo.js';
import pickup from './pickup.js';
import dropoff from './dropoff.js';
import wait from './wait.js';
import loseWanted from './loseWanted.js';

export const STEPS = new Map([goto, enterVehicle, driveTo, pickup, dropoff, wait, loseWanted].map((s) => [s.type, s]));
export const STEP_TYPES = [...STEPS.keys()];
