// How pedestrians deal with vehicles: jump out of the way of a fast one, get knocked down
// when hit, step aside for a slow one. Used only by ./index.js.
//
// The pedestrians feature never imports the vehicles feature: vehicles are simply the
// moving circles in world.collision.dynamic that are marked  kind: 'vehicle'  (they carry
// vx, vz, speed and `owner` = the vehicle). Numbers: data/pedestrians.json → behaviour.vehicles.
//
// Owner request 2026-12-04 (data/combat.json → runOver): Shoumik's vehicle kills anyone it hits
// at playerKillSpeed, nobody jumps out of HIS way (dodgePlayer), and driving over someone lying
// on the road crushes him (checkLying). Heavy bleeding: fx.gore (src/entities/effects/gore.js).

import { vehicleImpact } from './impact.js';

export class RoadSense {
  /** @param {object} ctx { game, cfg (behaviour), radius, brain, rng, shout, killSpeed, runOver (combat.json → runOver), gore, kill(ped, by, dx, dz, opts) } */
  constructor(ctx) {
    this.ctx = ctx;
    this.moving = [];
  }

  /** Once a frame: which vehicle circles are moving at all? */
  collect() {
    this.moving.length = 0;
    for (const o of this.ctx.game.world.collision.dynamic) {
      if (o.kind === 'vehicle' && o.speed > 0.6) this.moving.push(o);
    }
    return this.moving.length;
  }

  /** @returns {boolean} true when the pedestrian reacted (dived or was hit) */
  check(ped) {
    const { game, cfg, radius, brain, rng, shout } = this.ctx;
    const V = cfg.vehicles;
    for (const o of this.moving) {
      const dx = ped.x - o.x, dz = ped.z - o.z;
      if (Math.abs(dx) > V.checkRange || Math.abs(dz) > V.checkRange) continue;
      const vdx = o.vx / o.speed, vdz = o.vz / o.speed;
      const ahead = dx * vdx + dz * vdz;       // metres in front of the vehicle
      const side = dx * vdz - dz * vdx;        // metres to one side of its path
      const sign = side >= 0 ? 1 : -1;
      const byPlayer = o.owner?.driver === 'player';
      if (dx * dx + dz * dz < (o.r + radius) ** 2 && ahead > -0.2) {
        if (o.speed < V.hitSpeed) {
          // Nudged by a crawling vehicle: shuffle aside.
          ped.x += vdz * sign * 0.06;
          ped.z -= vdx * sign * 0.06;
          continue;
        }
        // Run over (2026-12-01): a ragdoll or a fall animation on a physics arc (./impact.js).
        // data/combat.json → people.runOverKillSpeed (traffic) / runOver.playerKillSpeed (Shoumik).
        const killed = o.speed >= (byPlayer ? this.ctx.runOver.playerKillSpeed ?? this.ctx.killSpeed : this.ctx.killSpeed);
        if (killed) {
          this.ctx.kill(ped, byPlayer ? 'player' : 'traffic', vdx, vdz, { byVehicle: true });
          const gore = this.ctx.gore;
          gore?.gush(ped.x, ped.y + 0.9, ped.z, vdx, vdz);
          gore?.trail(ped);
          gore?.tyres(o.owner);
        }
        else {
          brain.knockDown(ped);
          shout(ped, 'pain');
        }
        vehicleImpact(this.ctx, ped, o, side, killed, byPlayer);
        if (!killed) game.events.emit('ped:hit', { x: ped.x, z: ped.z, down: true, byVehicle: true });
        game.events.emit('danger:raised', { x: ped.x, z: ped.z, radius: V.hitDangerRadius, source: byPlayer ? 'player' : 'traffic' });
        if (byPlayer) game.events.emit('crime:committed', { type: 'hitPedestrian', x: ped.x, z: ped.z });
        return true;
      }
      if (o.speed < V.diveSpeed || ahead <= 0) continue;
      if (byPlayer && !this.ctx.runOver.dodgePlayer) continue;  // owner 2026-12-04: no dodging Shoumik
      const reach = o.speed * (byPlayer ? V.diveSeconds : V.diveSecondsAi) + o.r;
      if (ahead > reach || Math.abs(side) > o.r + radius + V.diveWidth) continue;
      brain.startDive(ped, vdz * sign, -vdx * sign);
      if (rng.chance(V.diveShoutChance)) shout(ped, 'dive');
      return true;
    }
    return false;
  }

  /**
   * Someone lying on the road (knocked down, getting up or dead) under a moving vehicle: the
   * living die, every body bleeds again (once per crushCooldown) and the tyres turn red.
   */
  checkLying(ped, dt) {
    const R = this.ctx.runOver;
    ped.crushIn = Math.max(0, (ped.crushIn || 0) - dt);
    if (ped.airborne || ped.crushIn > 0) return false;
    for (const o of this.moving) {
      if (o.speed < (R.overBodySpeed ?? 2)) continue;
      const dx = ped.x - o.x, dz = ped.z - o.z;
      if (dx * dx + dz * dz > (o.r + this.ctx.radius * 0.6) ** 2) continue;
      const byPlayer = o.owner?.driver === 'player';
      const vdx = o.vx / o.speed, vdz = o.vz / o.speed;
      ped.crushIn = R.crushCooldown ?? 0.8;
      const gore = this.ctx.gore;
      gore?.gush(ped.x, ped.y + 0.3, ped.z, vdx, vdz);
      gore?.bigPool(ped.x, ped.z);
      gore?.tyres(o.owner);
      if (ped.state !== 'dead') {
        this.ctx.kill(ped, byPlayer ? 'player' : 'traffic', vdx, vdz, { crushed: true });
        if (byPlayer) this.ctx.game.events.emit('crime:committed', { type: 'hitPedestrian', x: ped.x, z: ped.z });
      }
      this.ctx.game.events.emit('ped:crushed', { x: ped.x, z: ped.z, byPlayer });
      if (byPlayer) this.ctx.game.cameraRig?.shake?.(0.25);
      return true;
    }
    return false;
  }
}
