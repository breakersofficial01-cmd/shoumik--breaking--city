// JoltWorld (owner-approved 2026-12-01): a thin wrapper round Jolt Physics (WebAssembly, MIT,
// `jolt-physics` in index.html's import map, pinned version). It is the ONLY file that talks to
// Jolt. Used by src/features/physicsFx/ for visual extras only (debris, flying wrecks, thrown
// people); the game's own arcade physics still drives everything else.
//
//   const w = await JoltWorld.create({ gravity, maxBodies })   (downloads Jolt on first use)
//   w.addStatic(x0, y0, z0, x1, y1, z1)        → id       box that never moves (walls, ground slab)
//   w.addBox(hx, hy, hz, pos, quat, o)          → id       dynamic box (half sizes), o = { restitution, friction }
//   w.addCapsule(halfHeight, radius, pos, o)    → id       dynamic upright capsule
//   w.setVelocity(id, v, w)   w.pose(id, outPos, outQuat)   w.active(id)   w.remove(id)
//   w.step(dt, steps)
// Positions / velocities are plain { x, y, z }; quaternions { x, y, z, w }. An id of 0 = not made
// (the world is full: maxBodies).

let joltPromise = null;

/** Download + start Jolt once (shared). */
export function loadJolt() {
  if (!joltPromise) joltPromise = import('jolt-physics').then((m) => m.default());
  return joltPromise;
}

const L_STATIC = 0, L_MOVING = 1;

export class JoltWorld {
  static async create({ gravity = 9.81, maxBodies = 400 } = {}) {
    const J = await loadJolt();
    return new JoltWorld(J, gravity, maxBodies);
  }

  constructor(J, gravity, maxBodies) {
    this.J = J;
    this.max = maxBodies;
    const settings = new J.JoltSettings();
    const pairs = new J.ObjectLayerPairFilterTable(2);
    pairs.EnableCollision(L_STATIC, L_MOVING);
    pairs.EnableCollision(L_MOVING, L_MOVING);
    const bp = new J.BroadPhaseLayerInterfaceTable(2, 2);
    bp.MapObjectToBroadPhaseLayer(L_STATIC, new J.BroadPhaseLayer(0));
    bp.MapObjectToBroadPhaseLayer(L_MOVING, new J.BroadPhaseLayer(1));
    settings.mObjectLayerPairFilter = pairs;
    settings.mBroadPhaseLayerInterface = bp;
    settings.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(settings.mBroadPhaseLayerInterface, 2, settings.mObjectLayerPairFilter, 2);
    settings.mMaxBodies = maxBodies + 16;
    this.jolt = new J.JoltInterface(settings);
    J.destroy(settings);
    this.system = this.jolt.GetPhysicsSystem();
    this.bodies = this.system.GetBodyInterface();
    this.system.SetGravity(new J.Vec3(0, -gravity, 0));
    this.map = new Map();   // our id → Jolt Body
    this.nextId = 1;
    this._v = new J.Vec3(0, 0, 0);
    this._w = new J.Vec3(0, 0, 0);
  }

  get count() { return this.map.size; }

  add(shape, pos, quat, motion, layer, o = {}) {
    const J = this.J;
    if (this.map.size >= this.max) return 0;
    const q = quat ? new J.Quat(quat.x, quat.y, quat.z, quat.w) : new J.Quat(0, 0, 0, 1);
    const p = new J.RVec3(pos.x, pos.y, pos.z);
    const cs = new J.BodyCreationSettings(shape, p, q, motion, layer);
    cs.mRestitution = o.restitution ?? 0.2;
    cs.mFriction = o.friction ?? 0.6;
    const body = this.bodies.CreateBody(cs);
    J.destroy(cs); J.destroy(p); J.destroy(q);
    this.bodies.AddBody(body.GetID(), motion === J.EMotionType_Static ? J.EActivation_DontActivate : J.EActivation_Activate);
    const id = this.nextId++;
    this.map.set(id, body);
    return id;
  }

  addStatic(x0, y0, z0, x1, y1, z1) {
    const J = this.J;
    const half = new J.Vec3(Math.max(0.05, (x1 - x0) / 2), Math.max(0.05, (y1 - y0) / 2), Math.max(0.05, (z1 - z0) / 2));
    const shape = new J.BoxShape(half, 0.02, null);
    J.destroy(half);
    return this.add(shape, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 }, null, J.EMotionType_Static, L_STATIC);
  }

  addBox(hx, hy, hz, pos, quat, o) {
    const J = this.J;
    const half = new J.Vec3(hx, hy, hz);
    const shape = new J.BoxShape(half, Math.min(0.05, hx * 0.2, hy * 0.2, hz * 0.2), null);
    J.destroy(half);
    return this.add(shape, pos, quat, J.EMotionType_Dynamic, L_MOVING, o);
  }

  addCapsule(halfHeight, radius, pos, o) {
    const J = this.J;
    return this.add(new J.CapsuleShape(halfHeight, radius), pos, null, J.EMotionType_Dynamic, L_MOVING, o);
  }

  /** Linear velocity v and angular velocity w (rad/s), { x, y, z }. */
  setVelocity(id, v, w) {
    const b = this.map.get(id);
    if (!b) return;
    this._v.Set(v.x, v.y, v.z);
    this.bodies.SetLinearVelocity(b.GetID(), this._v);
    if (w) { this._w.Set(w.x, w.y, w.z); this.bodies.SetAngularVelocity(b.GetID(), this._w); }
  }

  /** Writes the body's position / rotation into outPos { x, y, z } / outQuat { x, y, z, w }. */
  pose(id, outPos, outQuat) {
    const b = this.map.get(id);
    if (!b) return false;
    const p = b.GetPosition();
    outPos.x = p.GetX(); outPos.y = p.GetY(); outPos.z = p.GetZ();
    if (outQuat) { const q = b.GetRotation(); outQuat.x = q.GetX(); outQuat.y = q.GetY(); outQuat.z = q.GetZ(); outQuat.w = q.GetW(); }
    return true;
  }

  /** false once the body has come to rest (Jolt puts it to sleep). */
  active(id) {
    const b = this.map.get(id);
    return !!b && this.bodies.IsActive(b.GetID());
  }

  remove(id) {
    const b = this.map.get(id);
    if (!b) return;
    const bid = b.GetID();
    this.bodies.RemoveBody(bid);
    this.bodies.DestroyBody(bid);
    this.map.delete(id);
  }

  step(dt, steps = 1) {
    this.jolt.Step(dt, steps);
  }

  dispose() {
    for (const id of [...this.map.keys()]) this.remove(id);
    this.J.destroy(this.jolt);
  }
}
