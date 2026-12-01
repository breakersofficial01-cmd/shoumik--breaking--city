// Plane (Roadmap 2 S10): one small plane — arcade flying, no physics engine. Used only by the
// planes feature. Numbers: data/planes.json → physics (all types) and types.<id> (maxSpeed,
// accel, takeoffSpeed, stallSpeed, turnRate, health, length, span).
//
//   plane.input = { pitch -1..1 (+ = nose up), turn -1..1 (+ = right), throttle -1/0/1, brake bool }
//   plane.update(dt, top) → { wall, land }  impact speeds (m/s, 0 = none) for crash damage
//       top(x, z) = height of the highest solid thing there (src/entities/aircraft/obstacles.js)
//
// On the wheels: throttle pushes it along the ground, the stick steers the nose wheel, Space /
// throttle-down at 0 brakes. From rotateShare × takeoffSpeed pulling back lifts the nose; past
// takeoffSpeed with the nose up it leaves the ground. In the air: the nose sets the climb or
// sink (vy = speed × sin pitch), banking turns it, the nose levels by itself when the stick is
// let go (low over the ground with little throttle it settles into a gentle sink instead: an
// arcade landing assist). Below stallSpeed the wings lose their lift: it sinks fast and the nose drops (stall).
// Touching the ground gently = landing; too fast a sink or a steep bank = damage. Hitting
// anything taller than the wheels (buildings, hangars, the fence, hills) = a crash.
//
// It looks like a Vehicle to the rest of the game (x, y, z, heading, speed, vx, vz, position,
// distanceTo) so the chase camera, the police and the minimap can follow it.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (v, want, step) => v + clamp(want - v, -step, step);

export class Plane {
  constructor(id, type, T, P, model) {
    this.id = id;
    this.type = type;
    this.T = T;
    this.P = P;
    this.m = model;
    this.mesh = model.group;
    this.x = 0; this.y = 0; this.z = 0; this.heading = 0;
    this.speed = 0;            // along the nose (m/s, never backwards)
    this.vy = 0;
    this.pitch = 0;            // + = nose up (radians)
    this.roll = 0;             // + = right wing down
    this.yawRate = 0;
    this.throttle = 0;         // 0..1
    this.rpm = 0;              // propeller (follows the throttle; idles while someone sits in it)
    this.grounded = true;
    this.stalled = false;
    this.health = T.health;
    this.state = 'ok';         // ok | burning
    this.burn = 0;
    this.driver = null;        // 'player' while Shoumik flies it
    this.tags = {};            // field, spot, owned (index), resident, moved, stolen
    this.input = { pitch: 0, turn: 0, throttle: 0, brake: false };
    this.time = Math.random() * 10;
    this.removed = false;
    this.floorY = 0;           // ground / roof under it last frame (landing assist)
    this.drag = T.accel / (T.maxSpeed * T.maxSpeed); // full throttle levels off at maxSpeed
    // Probe points [left, forward] (metres): nose, tail, both wing tips, the middle.
    const L = T.length / 2, S = T.span / 2;
    this.probes = [[0, 0], [0, L * 0.95], [0, -L * 0.95], [S * 0.95, 0], [-S * 0.95, 0]];
  }

  get position() { return this; }
  get vx() { return Math.sin(this.heading) * this.speed * Math.cos(this.pitch); }
  get vz() { return Math.cos(this.heading) * this.speed * Math.cos(this.pitch); }
  get forwardSpeed() { return this.speed; }

  place(x, y, z, heading) {
    this.x = x; this.y = y; this.z = z; this.heading = heading;
    this.speed = this.vy = this.yawRate = this.pitch = this.roll = 0;
    this.throttle = 0;
    this.grounded = true;
    this.sync(0);
  }

  /** Distance from a point to the plane (a circle round the fuselage), 0 inside. */
  distanceTo(x, z) {
    return Math.max(0, Math.hypot(x - this.x, z - this.z) - this.T.length * 0.3);
  }

  /** Local [left, up, forward] → world point (ignores pitch / roll: used on the ground). */
  localToWorld(p, out = {}) {
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    out.x = this.x + p[0] * c + p[2] * s;
    out.y = this.y + p[1];
    out.z = this.z - p[0] * s + p[2] * c;
    return out;
  }

  /** Highest `top` under the probes at (x, z) not above maxY, and whether anything is above it. */
  probe(x, z, heading, top, maxY) {
    const c = Math.cos(heading), s = Math.sin(heading);
    let floor = -Infinity, wall = false;
    for (const [lx, lz] of this.probes) {
      const h = top(x + lx * c + lz * s, z - lx * s + lz * c);
      if (h > maxY) wall = true;
      else if (h > floor) floor = h;
    }
    return { floor, wall };
  }

  update(dt, top) {
    const P = this.P, T = this.T, inp = this.input;
    this.time += dt;
    const out = { wall: 0, land: 0 };
    const ok = this.state === 'ok';
    // Throttle (no pilot / burning: the engine winds down).
    if (this.driver && ok) this.throttle = clamp(this.throttle + inp.throttle * P.throttleRate * dt, 0, 1);
    else this.throttle = toward(this.throttle, 0, dt * 0.5);
    this.rpm = toward(this.rpm, this.driver && ok ? 0.25 + this.throttle * 0.75 : 0, dt * 1.2);
    const thrust = this.throttle * T.accel;
    const drag = this.drag * this.speed * this.speed;

    if (this.grounded) {
      // Rolling: friction, brakes, nose-wheel steering; the nose lifts near take-off speed.
      const braking = inp.brake || (inp.throttle < 0 && this.throttle <= 0.001);
      const fr = P.rollFriction + (braking ? P.brake : 0) + (this.driver ? 0 : P.brake * 0.3);
      this.speed = Math.max(0, this.speed + (thrust - drag) * dt - fr * dt);
      const steer = -inp.turn * P.groundTurn * Math.min(1, this.speed / 4) / (1 + this.speed / 18);
      this.yawRate = toward(this.yawRate, steer, dt * 3);
      this.roll = toward(this.roll, 0, dt * 2);
      const canRotate = this.speed >= T.takeoffSpeed * P.rotateShare;
      const wantPitch = canRotate && inp.pitch > 0 ? Math.min(P.maxPitch * 0.6, inp.pitch * P.maxPitch) : 0;
      this.pitch = toward(this.pitch, wantPitch, P.pitchRate * dt);
      this.vy = 0;
      this.stalled = false;
      if (this.speed >= T.takeoffSpeed && this.pitch >= P.liftPitch) {
        this.grounded = false;
        this.vy = this.speed * Math.sin(this.pitch) * 0.5;
      }
    } else {
      // Flying: bank to turn, the stick sets the nose, the nose levels by itself.
      const wantRoll = inp.turn * P.maxBank;
      this.roll = toward(this.roll, wantRoll, P.bankRate * dt);
      this.yawRate = -(this.roll / P.maxBank) * T.turnRate * Math.min(1, this.speed / T.takeoffSpeed);
      this.stalled = this.speed < T.stallSpeed;
      if (this.stalled) this.pitch = toward(this.pitch, -0.35, P.stallNoseDrop * dt);
      else if (inp.pitch) this.pitch = clamp(this.pitch + inp.pitch * P.pitchRate * dt, -P.maxPitch, P.maxPitch);
      else {
        // Stick let go: the nose levels — except low over the ground with little throttle, where it
        // settles into a gentle sink (arcade landing assist: let go to touch down softly).
        const settle = this.y - this.floorY < P.settleHeight && this.throttle < P.settleThrottle ? -P.settlePitch : 0;
        this.pitch = toward(this.pitch, settle, P.pitchReturn * dt);
      }
      const lift = clamp((this.speed - T.stallSpeed) / Math.max(1, T.takeoffSpeed - T.stallSpeed), 0, 1);
      const wantVy = this.speed * Math.sin(this.pitch) * lift - (1 - lift) * P.stallSink;
      this.vy = toward(this.vy, wantVy, P.verticalAccel * dt);
      this.speed = Math.max(0, this.speed + (thrust - drag - P.gravity * Math.sin(this.pitch) * P.climbCost) * dt);
    }

    // Move: walls first, then the floor (landing / rolling over the ground).
    const heading = wrap(this.heading + this.yawRate * dt);
    const hs = this.speed * Math.cos(this.pitch);
    let nx = this.x + Math.sin(heading) * hs * dt, nz = this.z + Math.cos(heading) * hs * dt;
    let ny = this.y + this.vy * dt;
    const reach = Math.max(this.y, ny) + P.stepUp;
    let hit = this.probe(nx, nz, heading, top, reach);
    if (hit.wall) {
      out.wall = this.speed;
      nx = this.x; nz = this.z;
      this.speed = 0;
      this.vy = Math.min(this.vy, 0);
      hit = this.probe(nx, nz, this.heading, top, reach);
      if (hit.wall) hit = this.probe(nx, nz, this.heading, top, Infinity); // stuck inside: stand on it
    } else this.heading = heading;
    const floor = hit.floor;
    this.floorY = floor;
    const ceiling = floor + P.maxAltitude;
    if (ny > ceiling) { ny = ceiling; this.vy = Math.min(0, this.vy); }
    if (this.grounded) {
      if (ny > floor + 1.2) { this.grounded = false; this.vy = 0; } // rolled off an edge
      else ny = floor;
    } else if (ny <= floor) {
      // Touch down: a gentle sink is a landing, a hard one or a steep bank costs health.
      out.land = Math.max(0, -this.vy) + (Math.abs(this.roll) > P.landRoll ? this.speed * 0.3 : 0) + (this.pitch < -0.2 ? this.speed * 0.4 : 0);
      ny = floor;
      this.vy = 0;
      this.grounded = true;
    }
    this.x = nx; this.z = nz; this.y = ny;
    this.sync(dt);
    return out;
  }

  /** Model pose: nose pitch, bank, spinning propeller, blinking beacon. */
  sync(dt) {
    const m = this.m;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.set(-this.pitch, this.heading, this.roll);
    if (m.prop) {
      m.prop.rotation.z += this.rpm * this.P.propSpin * dt;
      m.blur.visible = this.rpm > 0.4;
      m.blur.material.opacity = Math.max(0, this.rpm - 0.4) * 0.45;
      m.prop.visible = this.rpm < 0.85;
    }
    m.beacon.visible = Math.floor(this.time * 1.4) % 2 === 0;
  }
}
