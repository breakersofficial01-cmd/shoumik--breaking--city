// A driver Shoumik dragged out of his vehicle wants it back (2026-12-03). Used by ./index.js
// (start) and ./brain.js (state 'reclaim', every frame).
//
//   1. He stumbles on the spot (stays on his feet), shouts, then runs back to his driver's door.
//   2. Shoumik is still sitting in it and it is (nearly) stopped → he tugs at the door for a moment,
//      then DRAGS HIM OUT (vehicle:pullOut → the vehicles feature makes Shoumik get out with a
//      small hit), climbs back in and drives away (traffic:adopt).
//   3. Shoumik got out and stands next to him → he fights Shoumik (brain 'fight').
//   4. The car is empty and Shoumik is away from him → he simply gets back in and drives off.
//   5. Shoumik drives off → he chases on foot, and gives up (angry shout) once the car is far
//      or after giveUpSeconds.
// The pedestrians feature never imports the vehicles feature: it reads the shared fleet
// (entities/vehicles/fleet.js, like traffic does) and talks through events.
// Numbers: data/pedestrians.json → behaviour.carOwner.

const _door = { x: 0, y: 0, z: 0 };

export class CarOwner {
  /** @param {object} ctx { game, cfg (behaviour), fleet, brain, shout } */
  constructor(ctx) {
    this.ctx = ctx;
  }

  /** He was just thrown out of vehicle v; archetype = the pedestrians.json archetype he wears. */
  start(ped, v, archetype) {
    const C = this.ctx.cfg.carOwner;
    ped.carId = v.id;
    ped.carArch = archetype;
    ped.fighter = true;
    ped.hp = this.ctx.cfg.fighterHealth;
    ped.pullT = 0;
    ped.pulled = false;
    ped.stumble = C.stumbleSeconds;
    ped.animator.play('hit');                       // knocked aside — but on his feet
    this.ctx.brain.setState(ped, 'reclaim', C.giveUpSeconds);
  }

  giveUp(ped) {
    this.ctx.shout(ped, 'angry');
    ped.carId = null;
    this.ctx.brain.calm(ped);
  }

  /** Brain state 'reclaim' (one frame). */
  update(ped, dt) {
    const { game, cfg, fleet, brain, shout } = this.ctx;
    const C = cfg.carOwner;
    const v = ped.carId != null ? fleet.byId(ped.carId) : null;
    if (!v || v.removed || v.state !== 'ok') { ped.carId = null; brain.startFlee(ped, ped, false); return; }
    if (ped.stumble > 0) { ped.stumble -= dt; ped.speed = 0; return; }
    const player = game.player;
    const inside = player.vehicle === v && player.mode !== 'onFoot';
    // His door (the driver's side).
    const W = v.T.size[1] / 2 + C.doorGap;
    const seat = v.T.seat || [0, 0, 0];
    v.localToWorld([(seat[0] >= 0 ? 1 : -1) * W, 0, seat[2]], _door);
    const dx = _door.x - ped.x, dz = _door.z - ped.z;
    const atDoor = Math.hypot(dx, dz) < C.doorReach;
    const carDist = Math.hypot(v.x - ped.x, v.z - ped.z);
    if (carDist > C.giveUpDistance || (ped.timer <= 0 && !atDoor)) { this.giveUp(ped); return; }

    if (inside) {
      if (!atDoor) { ped.pullT = 0; brain.step(ped, dx, dz, C.runSpeed, dt, true); return; }
      ped.speed = 0;
      brain.face(ped, v.x - ped.x, v.z - ped.z, dt);
      if (v.speed > C.pullMaxSpeed || ped.pulled) return;        // he can only grab a slow car
      ped.pullT += dt;
      if (ped.animator.current !== 'punch' && ped.pullT < C.pullSeconds) ped.animator.play('punch', { side: 1 });
      if (ped.pullT >= C.pullSeconds) {
        ped.pulled = true;
        shout(ped, 'reclaim');
        game.events.emit('vehicle:pullOut', { id: v.id, x: ped.x, z: ped.z });
      }
      return;
    }
    if (player.vehicle === v) { ped.speed = 0; return; }           // he is climbing out: wait
    // Shoumik is out of the car and standing next to him (and he was not just dragged out): fight.
    if (player.mode === 'onFoot' && !ped.pulled) {
      const near = Math.hypot(player.position.x - ped.x, player.position.z - ped.z) < C.fightIfPlayerWithin;
      if (near) { ped.carId = null; shout(ped, 'angry'); brain.startFight(ped); return; }
    }
    if (v.driver && v.driver !== 'player') { ped.carId = null; brain.calm(ped); return; } // someone else has it
    if (!atDoor) { brain.step(ped, dx, dz, C.runSpeed, dt, true); return; }
    // Back in his seat: the traffic feature drives him away.
    if (!v.T.closed) fleet.setRider(v, ped.person?.look || null);
    if (ped.carArch) v.tags.riderArchetype = ped.carArch;
    v.input.handbrake = false;
    game.events.emit('traffic:adopt', { id: v.id });
    ped.carId = null;
    ped.boarded = true;                              // ./index.js removes him after this frame
  }
}
