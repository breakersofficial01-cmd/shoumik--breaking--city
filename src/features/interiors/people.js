// People inside an enterable building (Roadmap 2 S11): shopkeepers, the cashier, diners, the
// teacher, officers at Police HQ, the apartment guard. ADULTS ONLY (archetypes of
// data/pedestrians.json — every archetype there is an adult — or 'police' from data/police.json).
// Drawn by the shared crowd renderer; they exist only while Shoumik is inside that room.
// Low quality keeps only the ones marked `min` plus a share (data/interiors.json → peopleShare).
// 2026-12-04 (owner): everybody in a room can be shot, punched and killed
// (src/entities/people/shootable.js); when it happens the others duck for scareSeconds.
// Police HQ (2026-12-04, owner): hurting or killing an officer there sets off the alarm — the
// officers shoot back, more run in and the street police come (./hqFight.js).

import { Animator } from '../../entities/people/animator.js';
import { buildLook } from '../../entities/people/looks.js';
import { Rng } from '../../core/rng.js';
import { Shootables } from '../../entities/people/shootable.js';
import { HqFight } from './hqFight.js';

const DEG = Math.PI / 180;

export class RoomPeople {
  /**
   * @param {object} game
   * @param {object} crowd  acquireCrowd(game)
   * @param {object} room   buildRoom(...) result
   * @param {number} share  0..1 of the non-`min` people to show (quality)
   * @param {number} seed
   * @param {boolean} hq    the Police HQ lobby: officers fight back when attacked (./hqFight.js)
   */
  constructor(game, crowd, room, share, seed, hq = false) {
    this.crowd = crowd;
    this.room = room;
    this.people = [];
    this.scared = 0;
    const icfg = game.config.get('interiors');
    this.scareSeconds = icfg.scareSeconds;
    this.fight = hq && icfg.police?.hqFight ? new HqFight(game, this, icfg.police.hqFight, new Rng(seed ^ 0x7a11)) : null;
    // An officer hurt or killed by Shoumik in the HQ → alarm.
    const hurt = (s, info) => { if (this.fight && s.police && info.by === 'player') this.fight.raise(); };
    this.shots = new Shootables(game, { scare: () => this.scare(), hurt });
    const ped = game.config.get('pedestrians');
    const pol = game.config.get('police');
    const palettes = { ...ped.palettes, ...(pol.palettes || {}) };
    const rng = new Rng(seed);
    let extra = 0;
    for (const def of room.def.people || []) {
      if (!def.min) { extra += share; if (extra < 1) continue; extra -= 1; }
      const arch = def.archetype === 'police' ? pol.archetypes.police : ped.archetypes[def.archetype];
      if (!arch) continue;
      const look = buildLook(arch, palettes, rng);
      const animator = new Animator(look.dims, { idle: def.archetype === 'police' ? 'guard' : 'idle' });
      const person = crowd.add(look, animator.pose, animator);
      const p = room.toWorld(def.at[0], def.at[1]);
      Object.assign(person, { x: p.x, y: room.y, z: p.z, heading: room.angle + (def.face || 0) * DEG, groundY: room.y, far: false });
      if (def.sit) animator.play('sit');
      const shot = this.shots.add(person, animator, { police: def.archetype === 'police' });
      this.people.push({ person, animator, def, shot });
    }
  }

  update(dt) {
    for (const p of this.people) if (!p.hostile || p.shot.dead) p.animator.update(dt, { speed: 0 });
    this.fight?.update(dt);   // fighting officers move / animate themselves
    this.shots.update();
    if (this.scared > 0) {
      this.scared -= dt;
      // The scare is over: the living stand up again (or sit back down).
      if (this.scared <= 0) for (const p of this.people) if (!p.shot.dead && !p.hostile) p.def.sit ? p.animator.play('sit') : p.animator.stop('cower');
    }
  }

  /** Someone was shot or punched: everybody else alive ducks for a while. */
  scare() {
    this.scared = this.scareSeconds;
    for (const p of this.people) if (!p.shot.dead && !p.hostile && p.animator.current !== 'hit') p.animator.play('cower');
  }

  dispose() {
    this.shots.dispose();
    for (const p of this.people) this.crowd.remove(p.person);
    this.people = [];
  }
}
