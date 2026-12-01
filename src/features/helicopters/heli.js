// Helicopter (Roadmap 2 S9): one helicopter — light arcade flying, no physics engine.
// Used only by the helicopters feature. Numbers: data/helicopters.json → physics (all types) and
// types.<id> (speed / turn / climb multipliers, health).
//
//   heli.input = { forward -1..1, turn -1..1 (+ = right), lift -1..1 (+ = up) }
//   heli.update(dt, top) → { wall, land }  impact speeds (m/s, 0 = none) for crash damage
//       top(x, z) = height of the highest solid thing at that point (ground, roofs, props)
// The rotor must spin up (spinUpSeconds) before it lifts off; without a pilot it spins down and
// the helicopter sinks to whatever is below. Into a wall: it stops and bounces back. Onto the
// ground / a roof / a helipad: it lands (skids on y = top).
//
// It looks like a Vehicle to the rest of the game (x, y, z, heading, speed, vx, vz, position,
// distanceTo) so the chase camera, the police and the minimap can follow it.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (v, want, step) => v + clamp(want - v, -step, step);

// Hull test points (fractions of physics.radius): centre, nose, tail, both sides, and the rotor tips.
const PROBES = [[0, 0], [0, 0.7], [0, -1.3], [0.5, 0], [-0.5, 0], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]];

export class Helicopter {
  constructor(id, type, T, P, model) {
    this.id = id;
    this.type = type;
    this.T = T;
    this.P = P;
    this.m = model;
    this.mesh = model.group;
    this.x = 0; this.y = 0; this.z = 0; this.heading = 0;
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.yawRate = 0;
    this.rpm = 0;              // 0 = rotor still, 1 = full speed
    this.grounded = true;
    this.health = T.health;
    this.state = 'ok';         // ok | burning | wreck
    this.burn = 0;
    this.driver = null;        // 'player' while Shoumik flies it
    this.tags = {};            // tower, pad, owned (index), resident, moved
    this.input = { forward: 0, turn: 0, lift: 0 };
    this.time = Math.random() * 10;
    this.pitch = 0; this.roll = 0;
    this.removed = false;
    this.floorY = 0;           // height of what is under it (last frame), for the landing flare
  }

  get position() { return this; }
  /** Horizontal speed (m/s) — the chase camera swings behind while it moves. */
  get speed() { return Math.hypot(this.vx, this.vz); }
  /** Speed along the nose (negative = backwards). */
  get forwardSpeed() { return this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading); }

  place(x, y, z, heading) {
    this.x = x; this.y = y; this.z = z; this.heading = heading;
    this.vx = this.vz = this.vy = this.yawRate = 0;
    this.grounded = true;
    this.floorY = y;
    this.sync(0);
  }

  /** Distance from a point to the cabin (a circle), 0 inside. */
  distanceTo(x, z) {
    return Math.max(0, Math.hypot(x - this.x, z - this.z) - 2.2);
  }

  /** Local [left, up, forward] → world point. */
  localToWorld(p, out = {}) {
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    out.x = this.x + p[0] * c + p[2] * s;
    out.y = this.y + p[1];
    out.z = this.z - p[0] * s + p[2] * c;
    return out;
  }

  /** Highest `top` under the hull at (x, z) that is not above `maxY`, and whether anything is above it. */
  probe(x, z, heading, top, maxY) {
    const R = this.P.radius, c = Math.cos(heading), s = Math.sin(heading);
    let floor = -Infinity, wall = false;
    for (const [lx, lz] of PROBES) {
      const px = x + (lx * c + lz * s) * R, pz = z + (-lx * s + lz * c) * R;
      const h = top(px, pz);
      if (h > maxY) wall = true;
      else if (h > floor) floor = h;
    }
    return { floor, wall };
  }

  update(dt, top) {
    const P = this.P, T = this.T, inp = this.input;
    this.time += dt;
    const out = { wall: 0, land: 0 };
    // Rotor: spins up with a pilot, down without one (or when burning).
    const want = this.driver && this.state === 'ok' ? 1 : 0;
    this.rpm = toward(this.rpm, want, dt / P.spinUpSeconds);
    const power = this.state === 'ok' && this.rpm >= P.liftOffRpm;

    // Up / down.
    let wantVy;
    if (power) {
      wantVy = inp.lift > 0 ? inp.lift * P.climbRate * T.climb : inp.lift * P.descendRate;
      // Flare: close above whatever is below it, a powered helicopter sinks slower (soft landings).
      const over = this.y - this.floorY;
      if (over < P.flareHeight) wantVy = Math.max(wantVy, -(P.landingSpeed + (P.descendRate - P.landingSpeed) * Math.max(0, over) / P.flareHeight));
    } else wantVy = this.grounded ? 0 : -P.gravity * 2;
    this.vy = toward(this.vy, wantVy, (power ? P.verticalAccel : P.gravity) * dt);
    if (this.grounded && this.vy < 0) this.vy = 0;

    // Forward / back and turning (only once it is off the ground; on a pad it may turn slowly).
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    let fs = this.vx * s + this.vz * c;
    let ss = this.vx * c - this.vz * s; // + = to its left
    const flying = power && !this.grounded;
    const wantF = flying ? (inp.forward >= 0 ? inp.forward * P.maxSpeed * T.speed : inp.forward * P.backSpeed) : 0;
    fs = toward(fs, wantF, P.accel * dt * (flying ? 1 : 3));
    fs -= fs * Math.min(1, (flying ? P.drag * 0.05 : 4) * dt);
    ss -= ss * Math.min(1, P.drag * 2 * dt);
    const wantYaw = power ? -inp.turn * P.turnRate * T.turn * (this.grounded ? 0.4 : 1) : 0;
    this.yawRate = toward(this.yawRate, wantYaw, P.turnAccel * dt);
    const heading = wrap(this.heading + this.yawRate * dt);
    const hs = Math.sin(heading), hc = Math.cos(heading);
    this.vx = hs * fs + hc * ss;
    this.vz = hc * fs - hs * ss;

    // Move: walls first (horizontal), then the floor (landing).
    let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt;
    let ny = this.y + this.vy * dt;
    const reach = Math.max(this.y, ny) + P.stepUp;
    let hit = this.probe(nx, nz, heading, top, reach);
    if (hit.wall) {
      out.wall = this.speed;
      nx = this.x; nz = this.z;
      this.vx *= -P.bounce; this.vz *= -P.bounce;
      this.yawRate *= -0.3;
      hit = this.probe(nx, nz, this.heading, top, reach);
      if (hit.wall) hit = this.probe(nx, nz, this.heading, top, Infinity); // stuck inside: stand on it
    } else this.heading = heading;
    const floor = hit.floor;
    this.floorY = floor;
    const ceiling = floor + P.maxAltitude;
    if (ny > ceiling) { ny = ceiling; this.vy = Math.min(0, this.vy); }
    // Land when it touches the floor, or is just above it while sinking (not while climbing away).
    if (ny <= floor || (this.vy <= 0 && ny <= floor + P.clearance * 0.25)) {
      if (!this.grounded && this.vy < 0) out.land = -this.vy;
      ny = floor;
      this.vy = 0;
      this.grounded = true;
    } else if (ny > floor + 0.05) this.grounded = false;
    this.x = nx; this.z = nz; this.y = ny;
    this.sync(dt);
    return out;
  }

  /** Tilt into the move, gentle hover bob, spinning rotors. */
  sync(dt) {
    const P = this.P, m = this.m;
    const max = P.maxSpeed * this.T.speed;
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    const fs = this.vx * s + this.vz * c, ss = this.vx * c - this.vz * s;
    const air = !this.grounded;
    const wantPitch = air ? clamp(fs / max, -0.6, 1) * P.tiltForward : 0;
    const wantRoll = air ? clamp(-this.yawRate / P.turnRate, -1, 1) * P.tiltSide * 0.7 - clamp(ss / max, -1, 1) * P.tiltSide * 0.3 : 0;
    const a = Math.min(1, 3 * dt);
    this.pitch += (wantPitch - this.pitch) * a;
    this.roll += (wantRoll - this.roll) * a;
    const bob = air ? Math.sin(this.time * 1.6) * P.hoverBob : 0;
    this.mesh.position.set(this.x, this.y + bob, this.z);
    this.mesh.rotation.set(this.pitch, this.heading, this.roll);
    m.rotor.rotation.y += this.rpm * P.rotorSpin * dt;
    m.tail.rotation.x += this.rpm * P.rotorSpin * 1.6 * dt;
    m.blur.visible = this.rpm > 0.45;
    m.blur.material.opacity = Math.max(0, this.rpm - 0.45) * 0.35;
    m.beacon.visible = Math.floor(this.time * 1.5) % 2 === 0;
  }
}
