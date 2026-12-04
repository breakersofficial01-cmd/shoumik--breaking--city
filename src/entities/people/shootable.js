// Shootable people (2026-12-04, owner: "anyone anywhere can be killed"). Pedestrians and police
// have their own fighting code; this helper gives the same to everybody else who stands in a
// room or a venue: hotel / club / café staff, diners, dancers, the band (hotels feature), shop
// keepers, teachers, Police HQ officers, apartment guards (interiors feature), hotspot dancers.
//
//   const shots = new Shootables(game, { fx, scare: (x, z) => ... })  // fx = acquireCombatFx(game)
//   const s = shots.add(person, animator, { police })  // person = crowd.add(...) (x, y, z, heading)
//   shots.update()                           // every frame: targets follow the people
//   s.dead                                   // true once killed: skip your own animations for him
//   shots.remove(s) / shots.clear() / shots.dispose()
//
// Bullets and fire reach them through game.targets (src/core/targets.js → onHit); punches, bats
// and machetes through the player:attack event; blasts (grenades, exploding vehicles — e.g. a bus
// with its passengers) through the explosion event: inside people.explosionKillShare of the radius
// they die, further out they flinch. Numbers: data/combat.json → people
// (life / policeLife, bodyRadius, bodyHeight, fistLifeDamageWhenDown) — like a pedestrian.
// Killing one: he falls ('down', lies still), a blood pool spreads under him, ped:killed and
// crime:committed { murder } are sent (wanted stars like on the street); the rest of the room is
// scared (opts.scare). The body stays until the room / venue is thrown away.
// Police (opts.police, e.g. Police HQ officers, 2026-12-04): a hit is combat:hit { police } (the crime
// feature makes it 'assaultPolice') and a death is police:killed (crime 'killPolice', police stats)
// instead of assault / murder. opts.hurt(s, info) (constructor) is told about every hit and death.

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const REACH_Y = 2.5;  // a punch only reaches people on the same floor (rooms sit under the city)
const BLAST_Y = 4;    // a blast only reaches people this close in height (not a room under the street)

export class Shootables {
  /**
   * @param {object} game
   * @param {object} opts  { fx: CombatFx (blood), scare(x, z): called when someone is hurt or killed,
   *                         hurt(entry, info): called on every hit / death (info.by = who) }
   */
  constructor(game, opts = {}) {
    this.game = game;
    this.fx = opts.fx || game.combatFx || null;
    this.scare = opts.scare || null;
    this.hurt = opts.hurt || null;
    this.cfg = game.config.get('combat').people;
    this.list = new Set();
    this.offs = [
      game.events.on('player:attack', (e) => this.onMelee(e)),
      game.events.on('explosion', (e) => this.onBlast(e)),
    ];
  }

  /** Make a crowd person shootable. Returns the entry ({ dead, life, person, animator, target }). */
  add(person, animator, opts = {}) {
    const c = this.cfg;
    const police = !!opts.police;
    const s = { person, animator, police, dead: false, life: police ? c.policeLife : c.life };
    s.target = {
      kind: police ? 'police' : 'ped', police,
      x: person.x, y: person.y, z: person.z, r: c.bodyRadius, h: c.bodyHeight, owner: s,
      onHit: (info) => this.hit(s, info),
    };
    this.game.targets.add(s.target);
    this.list.add(s);
    return s;
  }

  /** Keep each target where its person is (waiters walk). Call every frame. */
  update() {
    for (const s of this.list) {
      const p = s.person;
      s.target.x = p.x; s.target.y = p.y; s.target.z = p.z;
    }
  }

  /** Shot, burnt or blown up. Returns 'killed' | 'hit' | null like the pedestrians. */
  hit(s, info) {
    if (s.dead) return null;
    s.life -= info.damage || 0;
    const p = s.person;
    if (info.kind === 'melee' && info.weapon !== 'fists') this.fx?.blood(p.x, p.y + 1.2, p.z, info.dirX || 0, info.dirZ || 0);
    if (s.life <= 0) { this.kill(s, info); return 'killed'; }
    if (info.kind !== 'fire' || Math.random() < 0.3) s.animator.play('hit');
    if (info.by === 'player') {
      // Melee sends its own combat:hit (onMelee); bullets / fire on an officer = assaulting the police.
      if (!s.police) this.game.events.emit('crime:committed', { type: 'assault', x: p.x, z: p.z });
      else if (info.kind !== 'melee') this.game.events.emit('combat:hit', { kind: 'police', by: 'player', police: true, killed: false });
    }
    this.hurt?.(s, info);
    this.scare?.(p.x, p.z);
    return 'hit';
  }

  kill(s, info = {}) {
    if (s.dead) return;
    const p = s.person;
    s.dead = true;
    s.life = 0;
    s.target.dead = true;
    const dirX = info.dirX || 0, dirZ = info.dirZ || 0;
    if (dirX || dirZ) p.heading = Math.atan2(-dirX, -dirZ); // falls away from the shot
    s.animator.play('down');
    this.fx?.pool(p.x + dirX * 0.5, p.z + dirZ * 0.5, null, p.y);
    if (s.police) this.game.events.emit('police:killed', { x: p.x, z: p.z, by: info.by || null }); // crime 'killPolice'
    else {
      this.game.events.emit('ped:killed', { x: p.x, z: p.z, by: info.by || null });
      if (info.by === 'player') this.game.events.emit('crime:committed', { type: 'murder', x: p.x, z: p.z });
    }
    this.hurt?.(s, info);
    this.scare?.(p.x, p.z);
  }

  /** A punch / bat / machete swing: hit the nearest person in front of Shoumik on his floor. */
  onMelee({ x, z, heading, range, arc, damage = 0, weapon = 'fists' }) {
    const py = this.game.player?.position.y ?? 0;
    let best = null, bestD = range;
    for (const s of this.list) {
      if (s.dead) continue;
      const p = s.person;
      if (Math.abs(p.y - py) > REACH_Y) continue;
      const dx = p.x - x, dz = p.z - z;
      const d = Math.hypot(dx, dz);
      if (d > bestD || (d > 0.3 && Math.abs(wrap(Math.atan2(dx, dz) - heading)) > arc / 2)) continue;
      best = s; bestD = d;
    }
    if (!best) return;
    // Fists hurt like hitting someone who is down on the street (a few punches kill).
    const dmg = weapon === 'fists' ? Math.max(damage, this.cfg.fistLifeDamageWhenDown) : damage;
    const killed = this.hit(best, { damage: dmg, kind: 'melee', weapon, by: 'player', x, z, dirX: Math.sin(heading), dirZ: Math.cos(heading) }) === 'killed';
    this.game.events.emit('combat:hit', { kind: best.target.kind, by: 'player', police: best.police, killed });
  }

  /** An explosion at (x, z): the near ones die, the others flinch. */
  onBlast({ x, z, radius, by = null }) {
    if (!(radius > 0)) return;
    const y = this.game.world.heightAt(x, z);
    for (const s of this.list) {
      if (s.dead) continue;
      const p = s.person;
      if (Math.abs(p.y - y) > BLAST_Y) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > radius) continue;
      const dirX = (p.x - x) / (d || 1), dirZ = (p.z - z) / (d || 1);
      if (d < radius * this.cfg.explosionKillShare) this.kill(s, { by, dirX, dirZ });
      else this.hit(s, { damage: 0, kind: 'explosion', by, dirX, dirZ });
    }
  }

  remove(s) {
    if (!s) return;
    this.game.targets.remove(s.target);
    this.list.delete(s);
  }

  clear() {
    for (const s of this.list) this.game.targets.remove(s.target);
    this.list.clear();
  }

  dispose() {
    this.clear();
    this.offs?.forEach((off) => off());
    this.offs = null;
  }
}
