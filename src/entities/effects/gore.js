// Run-over bleeding (owner request 2026-12-04): when a vehicle runs someone over there is a lot
// of blood. Part of the shared combat effects (./combatFx.js → fx.gore); used by the pedestrians,
// police and army features when a vehicle hits / crushes a person.
//
//   gore.gush(x, y, z, dirX, dirZ)   a big burst of drops (several sprays at once)
//   gore.bigPool(x, z)               the large pool where a run-over body comes to rest
//   gore.trail(body)                 the body leaves a smear on the road while it slides:
//                                    call gore.drag(body, groundY) every frame (body = { x, z, y })
//   gore.tyres(vehicle)              the vehicle that went through the blood leaves two red tyre
//                                    tracks for a few seconds (vehicle = anything with x, z)
// Everything is skipped when Blood is Off (Settings). Numbers: data/combat.json → runOver.

export class Gore {
  /** @param {import('./combatFx.js').CombatFx} fx  @param {object} R data/combat.json → runOver */
  constructor(fx, R) {
    this.fx = fx;
    this.R = R;
    this.wheels = [];   // { v, t, lx, lz }  vehicles leaving bloody tyre tracks
  }

  get on() { return this.fx.bloodOn; }

  gush(x, y, z, dirX = 0, dirZ = 0) {
    if (!this.on) return;
    const n = this.R.sprays ?? 4;
    for (let i = 0; i < n; i++) this.fx.blood(x, y + Math.random() * 0.5, z, dirX * (0.5 + Math.random()), dirZ * (0.5 + Math.random()));
  }

  bigPool(x, z) {
    if (!this.on) return;
    const [a, b] = this.R.poolSize || [2.2, 3.2];
    this.fx.pool(x, z, a + Math.random() * (b - a));
    // A couple of smaller splashes around the big pool.
    for (let i = 0; i < (this.R.splashes ?? 2); i++) {
      const ang = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 1.2;
      this.fx.pool(x + Math.sin(ang) * r, z + Math.cos(ang) * r, 0.4 + Math.random() * 0.5);
    }
  }

  /** Start a smear trail behind a body that is sliding along the road. */
  trail(body) {
    body.gore = { x: body.x, z: body.z, left: this.R.trailMetres ?? 14 };
  }

  /** Every frame for a body with a trail: drop a smear each R.smearEvery metres it slid. */
  drag(body, groundY) {
    const g = body.gore;
    if (!g || !this.on) return;
    if (body.y - groundY > 0.5) { g.x = body.x; g.z = body.z; return; } // in the air: no smear
    const dx = body.x - g.x, dz = body.z - g.z;
    const d = Math.hypot(dx, dz);
    const every = this.R.smearEvery ?? 0.9;
    if (d < every) return;
    const [a, b] = this.R.smearSize || [0.6, 1];
    this.fx.pool(g.x + dx / 2, g.z + dz / 2, a + Math.random() * (b - a), null, Math.atan2(dx, dz), (this.R.smearStretch ?? 2) * Math.min(2, d / every));
    g.x = body.x; g.z = body.z;
    g.left -= d;
    if (g.left <= 0) body.gore = null;
  }

  /** The vehicle went through blood: red tyre tracks for R.tyreSeconds. */
  tyres(v) {
    if (!this.on || !v) return;
    const w = this.wheels.find((e) => e.v === v);
    if (w) { w.t = this.R.tyreSeconds ?? 3; return; }
    this.wheels.push({ v, t: this.R.tyreSeconds ?? 3, lx: v.x, lz: v.z });
  }

  update(dt) {
    if (!this.wheels.length) return;
    const every = this.R.tyreEvery ?? 1.4;
    const T = this.R.tyreSeconds ?? 3, size = this.R.tyreSize ?? 0.3;
    for (const w of this.wheels) {
      w.t -= dt;
      const v = w.v;
      if (v.removed) { w.t = 0; continue; }
      const dx = v.x - w.lx, dz = v.z - w.lz;
      const d = Math.hypot(dx, dz);
      if (d < every) continue;
      if (d > every * 6) { w.lx = v.x; w.lz = v.z; continue; } // teleported
      // Two tracks, one under each side of the vehicle, fading as the tyres dry.
      const nx = dz / d, nz = -dx / d;
      const half = ((v.T?.size?.[1] ?? 1.8) / 2) * 0.75;
      const s = size * Math.max(0.35, w.t / T);
      for (const k of [-1, 1]) {
        this.fx.pool(w.lx + dx / 2 + nx * half * k, w.lz + dz / 2 + nz * half * k, s, null, Math.atan2(dx, dz), (d / s) * 0.9);
      }
      w.lx = v.x; w.lz = v.z;
    }
    this.wheels = this.wheels.filter((w) => w.t > 0);
  }
}
