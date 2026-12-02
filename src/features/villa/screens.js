// Pictures with images in Shoumik Villa: the two TV screens (Breaking School logo while the TV
// is off, a soft "playing" glow while it is on), the logo plate on the boundary wall at the gate
// and a framed logo in the living room. The logo files are in the asset registry
// (data/assets.json → image.brand.*); without them the screen shows the brand name in text.

import * as THREE from 'three';
import { log } from '../../core/debug.js';

/** Canvas with the logo centred on a dark gradient (the TV "off" picture). */
function logoCanvas(img, w, h, colors, share = 0.62, fallback = 'Breaking School') {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, w * 0.7);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(1, colors[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  if (img?.width) {
    const lw = w * share, lh = lw * (img.height / img.width);
    g.drawImage(img, (w - lw) / 2, (h - lh) / 2, lw, lh);
  } else {
    g.fillStyle = '#ffb21e';
    g.font = `800 ${Math.round(h * 0.16)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(fallback, w / 2, h / 2);
  }
  return c;
}

/** The "on" picture: a dim screen with a play triangle (the real video is the DOM player). */
function playingCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0c10';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.moveTo(w * 0.46, h * 0.38);
  g.lineTo(w * 0.46, h * 0.62);
  g.lineTo(w * 0.56, h * 0.5);
  g.fill();
  return c;
}

const texOf = (canvas) => {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

export class VillaScreens {
  /**
   * @param {object} game  @param {object} cfg data/villa.json
   * @param {(x:number,z:number)=>{x:number,z:number}} toWorld  local → world
   * @param {object} site  landmark site ({ y, angle })
   * @param {THREE.Object3D} parent
   */
  constructor(game, cfg, toWorld, site, parent) {
    this.game = game;
    this.cfg = cfg;
    this.toWorld = toWorld;
    this.site = site;
    this.parent = parent;
    this.tvs = new Map(); // id → { mesh, cfg, on }
    this.textures = [];
    this.offTex = null;
    this.onTex = texOf(playingCanvas(256, 144));
    this.textures.push(this.onTex);
  }

  /** Place a flat picture facing local +z (facing 1) or −z (facing −1). */
  plane(width, height, tex, x, y, z, facing) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    mat.color.setScalar(0.92); // a touch under white so bloom does not blow the logo out
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    const p = this.toWorld(x, z);
    mesh.position.set(p.x, this.site.y + y, p.z);
    mesh.rotation.y = this.site.angle + (facing > 0 ? 0 : Math.PI);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.parent.add(mesh);
    return mesh;
  }

  /** Load the logos (async, safe to fail) and make every picture. */
  async build(yard) {
    const load = async (id) => {
      try { return await this.game.assets.load(id); } catch (err) { log.warn(`villa: logo "${id}" missing (${err.message})`); return null; }
    };
    const logo = await load(this.cfg.tv.logo);
    const plateImg = await load(this.cfg.logoPlate.image);
    this.offTex = texOf(logoCanvas(logo, 1024, 576, this.cfg.tv.offColors));
    this.textures.push(this.offTex);
    for (const [id, tv] of Object.entries(this.cfg.tvs)) {
      const mesh = this.plane(tv.width, tv.height, this.offTex, tv.x, tv.y, tv.z + tv.facing * 0.004, tv.facing);
      mesh.name = `villa-tv-${id}`;
      this.tvs.set(id, { mesh, cfg: tv, on: false });
    }
    // Logo plate on the outside of the boundary wall, left of the gate (faces the street = +z).
    const L = this.cfg.logoPlate;
    if (plateImg) {
      const h = L.width * (plateImg.height / plateImg.width) * 1.25;
      const tex = texOf(logoCanvas(plateImg, 1024, Math.round(1024 * (h / L.width)), [L.background, L.background], 0.86));
      this.textures.push(tex);
      this.plane(L.width, h, tex, L.x, L.y, yard.half + 0.1, 1);
    }
    // A framed logo on the living-room side of the partition (seen when walking in the door).
    if (logo) {
      const tex = texOf(logoCanvas(logo, 1024, 360, ['#1c1f25', '#0c0d10'], 0.8));
      this.textures.push(tex);
      this.plane(2.6, 0.92, tex, -7.6, 1.85, -2.88, 1);
    }
  }

  /** TV picture on (dim "playing" screen behind the DOM player) or off (logo). */
  setOn(id, on) {
    const t = this.tvs.get(id);
    if (!t || t.on === on) return;
    t.on = on;
    t.mesh.material.map = on ? this.onTex : this.offTex;
    t.mesh.material.needsUpdate = true;
  }

  /** World corners of a TV picture (for placing the DOM player exactly over it). */
  corners(id) {
    const t = this.tvs.get(id);
    if (!t) return null;
    const { x, y, z, width: w, height: h, facing: f } = t.cfg;
    // Left/right as seen by somebody looking at the screen.
    const l = this.toWorld(x - f * w / 2, z), r = this.toWorld(x + f * w / 2, z);
    const Y = this.site.y;
    return [
      new THREE.Vector3(l.x, Y + y + h / 2, l.z), new THREE.Vector3(r.x, Y + y + h / 2, r.z),
      new THREE.Vector3(r.x, Y + y - h / 2, r.z), new THREE.Vector3(l.x, Y + y - h / 2, l.z),
    ];
  }

  dispose() {
    for (const t of this.tvs.values()) { t.mesh.geometry.dispose(); t.mesh.material.dispose(); }
    for (const tex of this.textures) tex.dispose();
    this.tvs.clear();
  }
}
