// Animals can be hurt and killed (owner request 2026-12-04, replaces the old "animals are never
// hurt" rule). Used only by ./index.js.
//
//   - Every live animal is a target in game.targets (kind 'animal'), so guns, fire, thrown
//     bottles and rockets hit it like a person. Aim lock prefers people (priority below 0).
//   - Shot / stabbed: blood sprays (only with Settings → Blood On, combatFx does that check), it
//     runs off and leaves small drips of blood while it runs (wounded).
//   - Life reaches 0: it falls on its side, a blood pool spreads under it; birds drop out of the
//     sky or off their wire first, swimmers float. The body sinks away after deadSeconds.
//   - Also: punches / bats / machetes (player:attack), explosions, and Shoumik's vehicle at speed.
//   - Killing an animal is NOT a crime (no wanted stars); other animals nearby flee.
//
// Sends: animal:killed { kind, x, z, by }, combat:hit { kind: 'animal', by, police: false, killed }
// Numbers: data/animals.json → combat.

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class AnimalCombat {
  /** @param {{game:object, cfg:object, fx:object, brain:object, spots:object, scareAt:Function}} ctx */
  constructor(ctx) {
    Object.assign(this, ctx);
    this.C = ctx.cfg.combat;
  }

  /** A new animal: give it life and a target. */
  attach(a) {
    const C = this.C, k = a.k;
    a.life = k.life ?? Math.round(Math.min(C.maxLife, Math.max(C.minLife, k.height * C.lifePerMetre)));
    a.wounded = 0;
    a.dripIn = 0;
    a.target = this.game.targets.add({
      kind: 'animal', x: a.x, y: a.y, z: a.z,
      r: Math.min(C.maxRadius, Math.max(C.minRadius, k.size * C.radiusShare)) * a.scale,
      h: k.height * a.scale, owner: a, priority: C.aimPriority,
      onHit: (info) => this.hit(a, info),
    });
  }

  /** The animal is gone from the world (despawned, trimmed, feature off). */
  detach(a) {
    if (a.target) this.game.targets.remove(a.target);
    a.target = null;
  }

  /** game.targets → onHit (bullets, fire, bottles). Returns 'killed' | 'hit' | null. */
  hit(a, info) {
    if (a.state === 'dead') return null;
    a.life -= info.damage || 0;
    const dx = info.dirX || 0, dz = info.dirZ || 0;
    if (a.life <= 0) { this.kill(a, info.by, dx, dz); return 'killed'; }
    a.wounded = this.C.bleedSeconds;
    this.brain.scare(a, info.x ?? a.x - dx, info.z ?? a.z - dz, true);
    return 'hit';
  }

  /** It dies: falls on its side (birds drop first), a pool of blood spreads under it. */
  kill(a, by = null, dirX = 0, dirZ = 0) {
    if (a.state === 'dead') return;
    const C = this.C;
    a.state = 'dead';
    a.life = 0;
    a.speed = 0;
    a.timer = C.deadSeconds;
    a.legAmp = 0; a.lie = 0; a.wings = 0; a.flap = 0; a.headYaw = 0; a.headPitch = 0; a.pitch = 0;
    a.noLegs = false;
    // Falls away from the shot: roll to the side the bullet pushes it.
    const side = Math.sin(wrap(Math.atan2(dirX, dirZ) - a.heading)) || (Math.random() < 0.5 ? 1 : -1);
    a.deadRoll = (side > 0 ? -1 : 1) * C.deadRoll;
    a.roll = a.roll || 0;
    a.falling = !a.water && (a.perched || a.y > this.spots.ground(a.x, a.z) + 0.3);
    a.perched = false;
    a.vy = Math.min(a.vy || 0, 0);
    a.pooled = false;
    a.deadBase = a.water ? a.bob || 0 : 0; // swimmers keep floating where they were
    if (a.target) a.target.dead = true;
    if (!a.falling) this.pool(a);
    this.game.events.emit('animal:killed', { kind: a.kind, x: a.x, z: a.z, by });
    this.scareAt(a.x, a.z, C.panicRadius);
  }

  /** The blood pool under a body (not on water). */
  pool(a) {
    if (a.pooled || a.water) return;
    a.pooled = true;
    const s = Math.min(this.C.poolSize[1], Math.max(this.C.poolSize[0], a.k.size * this.C.poolPerMetre));
    this.fx?.pool(a.x, a.z, s, a.y, a.heading, 1.4);
  }

  /** Every frame, a living animal: move its target with it, drip blood while wounded. */
  update(a, dt) {
    const t = a.target;
    if (t) { t.x = a.x; t.y = a.y + (a.bob || 0); t.z = a.z; }
    if (a.wounded > 0) {
      a.wounded -= dt;
      a.dripIn -= dt;
      if (a.dripIn <= 0 && !a.water && a.state !== 'fly') {
        a.dripIn = this.C.dripEvery;
        const d = this.C.dripSize;
        this.fx?.pool(a.x, a.z, d[0] + Math.random() * (d[1] - d[0]), a.y);
      }
    }
  }

  /**
   * Every frame, a dead animal: drop to the ground, tip over, sink away at the end.
   * Returns true when the body should be removed.
   */
  updateDead(a, dt) {
    const C = this.C;
    a.timer -= dt;
    if (a.falling) {
      a.vy -= C.gravity * dt;
      a.y += a.vy * dt;
      const g = this.spots.ground(a.x, a.z);
      if (a.y <= g) { a.y = g; a.falling = false; a.vy = 0; this.fx?.blood(a.x, g + 0.1, a.z, 0, 0); this.pool(a); }
    }
    a.roll += (a.deadRoll - a.roll) * Math.min(1, dt * C.fallSpeed);
    // Lying on its side the body's middle rests above the ground, not in it.
    const lift = Math.abs(Math.sin(a.roll)) * a.k.height * a.scale * C.sideLift;
    const sink = a.timer < C.fadeSeconds ? (1 - Math.max(0, a.timer) / C.fadeSeconds) * a.k.height * a.scale : 0;
    a.bob = a.deadBase + lift - sink;
    return a.timer <= 0;
  }

  /** Shoumik swung at something (fists, bat, machete): hit the nearest animal in front of him. */
  melee({ x, z, heading, range, arc, damage = 0, weapon = 'fists' }, list) {
    if (this.game.player?.indoor) return;
    let best = null, bestD = range + 0.3;
    for (const a of list) {
      if (a.state === 'dead' || a.state === 'fly' || a.perched || a.water) continue;
      const dx = a.x - x, dz = a.z - z;
      const d = Math.hypot(dx, dz) - (a.target?.r || 0);
      if (d > bestD) continue;
      if (Math.hypot(dx, dz) > 0.3 && Math.abs(wrap(Math.atan2(dx, dz) - heading)) > arc / 2) continue;
      best = a; bestD = d;
    }
    if (!best) return;
    const dirX = Math.sin(heading), dirZ = Math.cos(heading);
    if (weapon !== 'fists') this.fx?.blood(best.x, best.y + best.k.height * 0.6, best.z, dirX, dirZ);
    const r = this.hit(best, { damage: Math.max(damage, this.C.fistDamage), kind: 'melee', by: 'player', x, z, dirX, dirZ });
    this.game.events.emit('combat:hit', { kind: 'animal', by: 'player', police: false, killed: r === 'killed' });
  }

  /** A blast: animals close to the middle die, the rest are hurt by how close they were. */
  explosion({ x, z, radius = 6, by = null }, list) {
    for (const a of list) {
      if (a.state === 'dead') continue;
      const d = Math.hypot(a.x - x, a.z - z);
      if (d > radius) continue;
      const dirX = (a.x - x) / (d || 1), dirZ = (a.z - z) / (d || 1);
      this.fx?.blood(a.x, a.y + a.k.height * 0.5, a.z, dirX, dirZ);
      if (d < radius * this.C.explosionKillShare) this.kill(a, by, dirX, dirZ);
      else this.hit(a, { damage: this.C.explosionDamage * (1 - d / radius), kind: 'explosion', by, x, z, dirX, dirZ });
    }
  }

  /** Shoumik's vehicle ran into it fast enough: it dies, with blood. Returns true if killed. */
  runOver(a, v) {
    if (v !== this.game.player?.vehicle || Math.abs(v.speed || 0) < this.C.runOverSpeed) return false;
    const sp = Math.hypot(v.vx || 0, v.vz || 0) || 1;
    const dirX = (v.vx || 0) / sp, dirZ = (v.vz || 0) / sp;
    for (let i = 0; i < 3; i++) this.fx?.blood(a.x, a.y + a.k.height * 0.5, a.z, dirX, dirZ);
    this.kill(a, 'player', dirX, dirZ);
    this.game.events.emit('combat:hit', { kind: 'animal', by: 'player', police: false, killed: true });
    return true;
  }
}
