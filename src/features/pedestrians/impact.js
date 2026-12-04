// Hit by a vehicle (2026-12-01). Used only by ./roadSense.js (the hit) and ./index.js (each frame).
// Numbers: data/pedestrians.json → behaviour.vehicles.impact, data/combat.json → people.
//
// What happens when a car hits someone:
//   1. `ped:struck` is sent. On Medium/High, a 3D person near the camera becomes a real ragdoll
//      thrown by the car (src/features/physicsFx: Jolt; it sets e.handled). His position then
//      follows the ragdoll's hips, so he gets up — or lies dead — where the body landed.
//   2. Otherwise (Low, far people, Jolt not loaded, or the ragdoll cap) a fall animation picked by
//      the impact speed — stumble (slow), knocked back, flip over (fast) — plays while the body
//      flies a physics arc (gravity, bounces, then slides to a stop; walls stop it too).
//   3. Survivors get up with the getUp animation once they have settled (brain.js 'getup').
//      The dead fade out after people.vehicleDeadSeconds (3D bodies fade, code-built ones sink);
//      their blood pool appears where the body came to rest.
//   4. The player's own hits shake the camera, harder the faster he was going; the sound feature
//      plays a thump on `ped:struck`.

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * @param {object} ctx  { game, cfg (behaviour), radius }
 * @param {object} ped  the pedestrian (already knocked down or killed by the caller)
 * @param {object} o    the vehicle's moving circle (vx, vz, speed, r)
 * @param {number} sideDist  metres from the vehicle's centre line (+ = its right)
 */
export function vehicleImpact(ctx, ped, o, sideDist, killed, byPlayer) {
  const { game, cfg } = ctx;
  const V = cfg.vehicles, I = V.impact;
  const sp = o.speed, dx = o.vx / sp, dz = o.vz / sp;
  const side = Math.sign(sideDist || 1) * Math.max(0.3, Math.min(1, Math.abs(sideDist) / Math.max(0.5, o.r)));
  ped.heading = Math.atan2(-dx, -dz) + side * 0.35;   // facing the car: falls back along its path
  ped.getUpAfter = !killed;
  const e = { person: ped.person, x: ped.x, z: ped.z, vx: o.vx, vz: o.vz, speed: sp, side, killed, byPlayer, handled: false };
  game.events.emit('ped:struck', e);
  if (byPlayer) game.cameraRig?.shake?.(I.shake * clamp01(sp / I.shakeFullSpeed));
  ped.airborne = true;
  if (e.handled) return;                              // a ragdoll flies instead (physicsFx)
  // Fall animation + physics arc.
  const k = clamp01((sp - V.hitSpeed) / (I.fullSpeed - V.hitSpeed));
  const variant = sp < I.stumbleBelow ? 1 : sp < I.flipAbove ? 2 : 3;
  const lerp = (r) => r[0] + (r[1] - r[0]) * k;
  const carry = sp * lerp(I.carry), up = lerp(I.up), push = lerp(I.side) * side;
  ped.fly = { vx: dx * carry + dz * push, vy: up, vz: dz * carry - dx * push, y: 0, bounces: 0 };
  const air = (2 * up) / I.gravity;
  ped.animator.play('down', { variant, duration: variant === 1 ? I.stumbleSeconds : Math.max(0.6, air + 0.35) });
}

/**
 * Every frame for every active pedestrian, before the brain. Moves a flying body / follows a
 * ragdoll, fades the dead. Returns true when it set the body's height (a flying / sliding body:
 * the caller must then not snap it to the ground).
 */
export function updateImpact(ctx, ped, dt) {
  const { game, cfg, radius, fx, combat } = ctx;
  const person = ped.person;
  const rd = person?.ragdoll;
  let flying = false;
  if (rd) {
    // A ragdoll (Jolt): he is where its hips are.
    ped.x = rd.anchor.x; ped.z = rd.anchor.z;
    ped.airborne = rd.moving;
  } else if (ped.fly) {
    const I = cfg.vehicles.impact, f = ped.fly;
    ped.x += f.vx * dt; ped.z += f.vz * dt;
    if (game.world.collision.resolveCircle(ped, radius)) { f.vx *= -I.wallBounce; f.vz *= -I.wallBounce; }
    f.vy -= I.gravity * dt;
    f.y += f.vy * dt;
    if (f.y <= 0) {
      f.y = 0;
      if (f.vy < -I.minBounceSpeed && f.bounces < I.bounces) {
        f.vy = -f.vy * I.bounce; f.vx *= I.bounceKeep; f.vz *= I.bounceKeep; f.bounces++;
      } else {
        // On the ground: slide (roll) to a stop.
        f.vy = 0;
        const s = Math.hypot(f.vx, f.vz), d = I.slide * dt;
        if (s <= d) ped.fly = null;
        else { f.vx *= (s - d) / s; f.vz *= (s - d) / s; }
      }
    }
    ped.y = game.world.heightAt(ped.x, ped.z) + (ped.fly ? f.y : 0);
    flying = true;                                   // height set here (the caller must not snap it)
    ped.airborne = !!ped.fly;
  } else {
    ped.airborne = false;
  }
  if (ped.poolPending && !ped.airborne) { fx?.gore.bigPool(ped.x, ped.z); ped.poolPending = false; } // 2026-12-04: big pool
  // The dead of a car hit fade out at the end (3D bodies; code-built ones sink into the road).
  if (person && ped.state === 'dead' && ped.hitByCar) {
    const a = clamp01(ped.timer / combat.fadeSeconds);
    person.opacity = a;
    person.sink = (1 - a) * combat.sinkDepth;
  }
  return flying;
}
