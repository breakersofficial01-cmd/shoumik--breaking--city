// People inside an enterable building (Roadmap 2 S11): shopkeepers, the cashier, diners, the
// teacher, officers at Police HQ, the apartment guard. ADULTS ONLY (archetypes of
// data/pedestrians.json — every archetype there is an adult — or 'police' from data/police.json).
// Drawn by the shared crowd renderer; they exist only while Shoumik is inside that room.
// Low quality keeps only the ones marked `min` plus a share (data/interiors.json → peopleShare).

import { Animator } from '../../entities/people/animator.js';
import { buildLook } from '../../entities/people/looks.js';
import { Rng } from '../../core/rng.js';

const DEG = Math.PI / 180;

export class RoomPeople {
  /**
   * @param {object} game
   * @param {object} crowd  acquireCrowd(game)
   * @param {object} room   buildRoom(...) result
   * @param {number} share  0..1 of the non-`min` people to show (quality)
   * @param {number} seed
   */
  constructor(game, crowd, room, share, seed) {
    this.crowd = crowd;
    this.people = [];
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
      this.people.push({ person, animator, def });
    }
  }

  update(dt) {
    for (const p of this.people) p.animator.update(dt, { speed: 0 });
  }

  dispose() {
    for (const p of this.people) this.crowd.remove(p.person);
    this.people = [];
  }
}
