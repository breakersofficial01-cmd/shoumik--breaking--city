// Police HQ fight (owner request 2026-12-04: "if I kill the police inside the police
// headquarters, then also police comes after me").
//
// Inside Police HQ the officers normally just stand guard. The first time Shoumik hurts or kills
// one of them the ALARM goes off:
//   - crime 'policeHqAttack' (data/economy.json → wanted.crimes, 10 = at least 1 star at once),
//     so the street police come and wait for him at the HQ door (interiors rule: police wait outside)
//   - every officer still alive in the lobby draws his gun, turns to Shoumik and shoots
//     (the player feature lets this damage through indoors: player:damage { indoor: true })
//   - more officers (the black-uniform unit) run in through the door every reinforceEvery seconds,
//     up to maxInside alive at once and maxReinforcements in all
// Numbers: data/interiors.json → police.hqFight (accuracy, damage, fireEvery, …).
// Used by ./people.js (RoomPeople) when the room belongs to the Police HQ door.

import { buildLook } from '../../entities/people/looks.js';
import { Animator } from '../../entities/people/animator.js';

const SHOT_Y = 1.35;   // muzzle height above an officer's feet (m)
const BODY_Y = 1.2;    // where a bullet hits Shoumik (m above his feet)

export class HqFight {
  /**
   * @param {object} game
   * @param {object} people  the RoomPeople of the lobby (its list, shots, crowd, room)
   * @param {object} cfg     data/interiors.json → police.hqFight
   * @param {object} rng     Rng
   */
  constructor(game, people, cfg, rng) {
    this.game = game;
    this.people = people;
    this.cfg = cfg;
    this.rng = rng;
    this.alarm = false;
    this.reinforceIn = 0;
    this.sent = 0;
    const pol = game.config.get('police');
    this.arch = pol.archetypes[cfg.reinforcementArchetype] || pol.archetypes.police;
    this.palettes = { ...game.config.get('pedestrians').palettes, ...(pol.palettes || {}) };
  }

  /** An officer in the room was hurt or killed by Shoumik → the alarm (only once per visit). */
  raise() {
    if (this.alarm) return;
    this.alarm = true;
    this.reinforceIn = this.cfg.firstReinforcementSeconds;
    const p = this.game.player.position;
    this.game.events.emit('crime:committed', { type: 'policeHqAttack', x: p.x, z: p.z });
    this.game.events.emit('toast:show', { key: 'interior.hqAlarm', seconds: 4 });
    for (const e of this.people.people) if (e.def.archetype === 'police' && !e.shot.dead) this.arm(e);
  }

  /** A living officer starts fighting. */
  arm(e) {
    e.hostile = true;
    e.fireIn = this.rng.range(...this.cfg.firstShotSeconds);
    e.animator.play('aim', { hold: true });
  }

  /** One more officer runs in through the door. */
  reinforce() {
    const room = this.people.room;
    const side = (this.sent % 2 ? 1 : -1) * this.rng.range(0.4, 1.6);
    const at = room.toWorld(side, -1.2);
    const look = buildLook(this.arch, this.palettes, this.rng);
    const animator = new Animator(look.dims, { idle: 'guard' });
    const person = this.people.crowd.add(look, animator.pose, animator);
    Object.assign(person, { x: at.x, y: room.y, z: at.z, heading: room.angle + Math.PI, groundY: room.y, far: false });
    const shot = this.people.shots.add(person, animator, { police: true });
    const e = { person, animator, def: { archetype: 'police', reinforcement: true }, shot, runIn: this.cfg.runInSeconds };
    this.people.people.push(e);
    this.sent++;
    this.arm(e);
  }

  /** A police shot from officer e at Shoumik: hit or miss, tracer, damage. */
  shoot(e, dist) {
    const C = this.cfg, game = this.game, fx = game.combatFx;
    const o = e.person, p = game.player.position;
    const sx = o.x + Math.sin(o.heading) * 0.5, sy = o.y + SHOT_Y, sz = o.z + Math.cos(o.heading) * 0.5;
    e.animator.play('shoot');
    game.events.emit('police:fired', { x: o.x, z: o.z, rifle: !!e.def.reinforcement }); // the sound feature plays it
    const hit = this.rng.chance(Math.min(0.9, C.accuracy * Math.min(1.3, 8 / Math.max(1, dist))));
    const miss = hit ? 0 : this.rng.range(0.6, 1.4) * (this.rng.chance(0.5) ? 1 : -1);
    const dx = (p.x - o.x) / (dist || 1), dz = (p.z - o.z) / (dist || 1);
    const ex = p.x - dz * miss, ez = p.z + dx * miss, ey = p.y + BODY_Y + (hit ? 0 : this.rng.range(-0.4, 0.6));
    fx?.flash(sx, sy, sz);
    fx?.tracer(sx, sy, sz, ex, ey, ez);
    if (!hit) return;
    fx?.blood(p.x, p.y + BODY_Y, p.z, dx, dz);
    game.events.emit('player:damage', { amount: e.def.reinforcement ? C.reinforcementDamage : C.damage, by: 'police', x: o.x, z: o.z, indoor: true });
  }

  update(dt) {
    if (!this.alarm) return;
    const game = this.game, P = game.player;
    if (!P || P.dead) return;
    const C = this.cfg;
    const p = P.position;
    let alive = 0;
    for (const e of this.people.people) {
      if (!e.hostile || e.shot.dead) continue;
      alive++;
      const o = e.person;
      const dx = p.x - o.x, dz = p.z - o.z;
      const dist = Math.hypot(dx, dz);
      o.heading = Math.atan2(dx, dz);
      // Reinforcements run a few steps into the room first, then stand and shoot.
      let speed = 0;
      if (e.runIn > 0 && dist > C.keepDistance) {
        e.runIn -= dt;
        speed = C.runSpeed;
        o.x += (dx / dist) * speed * dt;
        o.z += (dz / dist) * speed * dt;
      }
      e.animator.update(dt, { speed });
      if (speed > 0) continue;
      if (e.animator.current !== 'aim' && e.animator.current !== 'shoot' && e.animator.current !== 'hit') e.animator.play('aim', { hold: true });
      e.fireIn -= dt;
      if (e.fireIn <= 0) {
        e.fireIn = this.rng.range(...(e.def.reinforcement ? C.reinforcementFireEvery : C.fireEvery));
        this.shoot(e, dist);
      }
    }
    this.reinforceIn -= dt;
    if (this.reinforceIn <= 0 && this.sent < C.maxReinforcements && alive < C.maxInside) {
      this.reinforceIn = C.reinforceEvery;
      this.reinforce();
    }
  }
}
