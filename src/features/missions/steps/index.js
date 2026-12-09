// Mission step types (Roadmap 4). One file per step type; this list is what the runner and the
// validator (src/content/missionValidator.js) accept. M2 adds race, chase, follow, escort,
// eliminate, survive, photo; M3 cutscene + dialogue.
//
// A step module is a plain object (no three.js, no DOM, so tools/missions-check.js can run it
// in Node):
//   type          the id used in data/missions.json → steps[].type
//   marker        'target' when the step shows a ring + map pin at its place (else none)
//   driving       true = the ring is drawn bigger (a car must hit it)
//   action        'photo' = index.js shows the 📷 button on the objective line
//   cinematic     M3: true = a cutscene (no objective line, no ring, the clocks and the
//                 mission-area rule stop while it plays)
//   update()      may also return { fail: '<reason>' } (strings mission.fail.<reason>)
//   start(ctx)    optional, once when the step begins (or resumes after a reload / retry)
//   update(ctx, dt) → true when the step is done
//   objective(ctx) → { key, vars } — the objective line (data/strings.json → mission.obj.*);
//                  a step's own `text` { en, bn } in the data wins over it
//
// ctx (made by runner.js) = { step, run, state, settings, emit, at(radius), hold(dt, ok),
//        resolve(spot), setTarget(pos, moving), actors (spawn cars / people), num, pick, nameOf,
//        cutscene (M3: the director, cutscene.js — play(step) / say(step) / isDone(scene)) … }
//   state = { x, z, heading, onFoot, inVehicle, driver, vehicleType, speed, stars, health,
//             vehicleOk, photo } this frame
//   run   = the live mission: { carried: Set, stepTime, holdTime, … }

import goto from './goto.js';
import enterVehicle from './enterVehicle.js';
import driveTo from './driveTo.js';
import pickup from './pickup.js';
import dropoff from './dropoff.js';
import wait from './wait.js';
import loseWanted from './loseWanted.js';
// Roadmap 4 M2
import race from './race.js';
import chase from './chase.js';
import follow from './follow.js';
import escort from './escort.js';
import eliminate from './eliminate.js';
import survive from './survive.js';
import photo from './photo.js';
// Roadmap 4 M3
import cutscene from './cutscene.js';
import dialogue from './dialogue.js';

export const STEPS = new Map([goto, enterVehicle, driveTo, pickup, dropoff, wait, loseWanted, race, chase, follow, escort, eliminate, survive, photo, cutscene, dialogue].map((s) => [s.type, s]));
export const STEP_TYPES = [...STEPS.keys()];
