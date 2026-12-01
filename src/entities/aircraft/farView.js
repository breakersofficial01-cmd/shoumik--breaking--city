// Far-city view while flying (Roadmap 2 S9; helicopters, and since S10 planes + passenger flights).
// The higher the helicopter flies above the ground, the further back the chase camera sits
// (cameraRig.pull up to data/camera.json → flying.maxPull) and the further the city is drawn
// (world.setViewBoost up to data/helicopters.json → farView.boost[quality]). Far chunks are
// built simple (ground + walls only) so phones keep their frame rate. Blends in between
// farView.minAltitude and fullAltitude; back to normal on landing / getting out.
// Roadmap 2 S10 (planes are fast): F.detail[quality] = share of the normal view kept in full detail
// while high (the rest is simple, so less rebuilding at 250 km/h), F.leadSeconds = chunks ahead
// of the craft (velocity × seconds) are built first.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class FarView {
  constructor(game, F, camFlying) {
    this.game = game;
    this.F = F;
    this.maxPull = camFlying?.maxPull ?? 1.6;
    this.k = 0;        // 0 = normal view, 1 = full far view (smoothed)
  }

  /** How far the view is pulled out right now (0..1), for tools. */
  get amount() { return this.k; }

  update(dt, heli) {
    const g = this.game, F = this.F;
    // Idle (nothing flying, already back to normal): leave the view alone — the helicopters, the
    // planes and the passenger flight each own one FarView and only the active one may change it.
    if (!heli && this.k === 0) return;
    let want = 0;
    if (heli) {
      const alt = heli.y - g.world.heightAt(heli.x, heli.z);
      want = clamp((alt - F.minAltitude) / Math.max(1, F.fullAltitude - F.minAltitude), 0, 1);
    }
    // Smooth, slower on the way out so the city does not pop in all at once.
    this.k += (want - this.k) * Math.min(1, dt * (want > this.k ? 0.6 : 1.5));
    if (Math.abs(want - this.k) < 0.005) this.k = want;
    const boost = 1 + ((F.boost?.[g.qualityName] ?? 1.5) - 1) * this.k;
    const detail = 1 - (1 - (F.detail?.[g.qualityName] ?? 1)) * this.k;
    g.world.setViewBoost(boost, F.simpleChunks !== false, detail);
    const lead = g.world.chunks.lead, ls = heli && F.leadSeconds ? F.leadSeconds : 0;
    lead.x = ls ? heli.vx * ls : 0;
    lead.z = ls ? heli.vz * ls : 0;
    g.cameraRig.pull = 1 + (this.maxPull - 1) * this.k;
  }

  /** Straight back to the normal view (got out, busted, quality changed). */
  reset() {
    this.k = 0;
    this.game.world.setViewBoost(1);
    this.game.world.chunks.lead.x = this.game.world.chunks.lead.z = 0;
    this.game.cameraRig.pull = 1;
  }
}
