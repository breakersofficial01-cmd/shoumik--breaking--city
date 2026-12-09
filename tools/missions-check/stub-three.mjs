// A tiny stand-in for three.js, ONLY for tools/missions-check (part A2): lets the missions feature
// run in Node without the CDN. It records positions / visibility; it draws nothing.
class Obj {
  constructor(geometry, material) {
    this.geometry = geometry; this.material = material; this.children = []; this.visible = true; this.parent = null; this.userData = {};
    this.position = vec(); this.rotation = vec(); this.scale = vec(1, 1, 1);
  }
  add(...c) { for (const o of c) { o.parent = this; this.children.push(o); } return this; }
  removeFromParent() { if (this.parent) this.parent.children = this.parent.children.filter((o) => o !== this); this.parent = null; }
}
function vec(x = 0, y = 0, z = 0) { return { x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } }; }
export class Color {
  constructor(c) { this.c = c; }
  multiplyScalar() { return this; } clone() { return new Color(this.c); } copy() { return this; } set(c) { this.c = c; return this; }
}
export class Group extends Obj {}
export class Mesh extends Obj {}
export class Scene extends Obj {}
class Geo { dispose() {} }
export class TorusGeometry extends Geo {}
export class CylinderGeometry extends Geo {}
export class MeshBasicMaterial {
  constructor(o = {}) { Object.assign(this, o); this.color = new Color(o.color); this.userData = {}; }
  dispose() {} addEventListener() {}
}
export const DoubleSide = 2;
export const AdditiveBlending = 2;
