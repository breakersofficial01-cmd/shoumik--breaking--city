// PadFrame (Roadmap 2 S10): the local frame of a flat terrain pad (data/terrain.json → pads).
// The airport and Sonali Town are laid out in METRES from the pad centre: x = east, z = south
// (same axes as the world), turned by `angle` degrees (0 = no turn). Shared by the airport and
// planes features (and the shops feature for a shop that stands on a pad).
//
//   const f = padFrame(world, 'airport', angleDeg)   → null when the pad (or the terrain) is off
//   f.toWorld(x, z)   local → world { x, z }        f.toLocal(x, z)   world → local
//   f.heading(deg)    a local heading in DEGREES (0 = facing +z / south, 90 = east) → world radians
//   f.y               the pad's ground height        f.pad   the terrain field pad

export class PadFrame {
  constructor(pad, angleDeg = 0) {
    this.pad = pad;
    this.angle = (angleDeg * Math.PI) / 180;
    this.cos = Math.cos(this.angle);
    this.sin = Math.sin(this.angle);
    this.cx = pad.cx;
    this.cz = pad.cz;
    this.y = pad.height || 0;
  }

  /** Local → world (the landmark Kit's turn: forward (sin a, cos a)). */
  toWorld(x, z) {
    return { x: this.cx + x * this.cos + z * this.sin, z: this.cz - x * this.sin + z * this.cos };
  }

  toLocal(x, z) {
    const dx = x - this.cx, dz = z - this.cz;
    return { x: dx * this.cos - dz * this.sin, z: dx * this.sin + dz * this.cos };
  }

  /** Local heading in degrees → world heading in radians. */
  heading(deg) {
    return (deg * Math.PI) / 180 + this.angle;
  }

  /** Is (x, z) inside the pad (plus margin metres)? */
  inside(x, z, margin = 0) {
    const p = this.pad;
    return x > p.x0 - margin && x < p.x1 + margin && z > p.z0 - margin && z < p.z1 + margin;
  }
}

/** The frame of terrain pad `id`, or null (terrain off / no such pad). */
export function padFrame(world, id, angleDeg = 0) {
  const pad = world.terrain?.field?.pads?.find((p) => p.id === id);
  return pad ? new PadFrame(pad, angleDeg) : null;
}
