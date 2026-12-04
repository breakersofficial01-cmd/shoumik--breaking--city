// Mixamo bodies for the real 3D people (2026-12-02). The owner's Mixamo characters
// (assets/people/mixamo/*.glb, packed by tools/people-kit/pack-mixamo.js) are drawn INSTEAD of
// the painted Kenney body for some people: each archetype in data/pedestrians.json (and the
// police / army archetypes) may list "realBodies": { "share": 0–1, "ids": ["remy", ...] }.
//
// The bodies carry no animations: they play Shoumik's own Mixamo clips (model.player.glb). The
// pack tool turned every bone frame into Shoumik's rest frame, so his clips fit with no
// retargeting; only the hips height is scaled (userData.hipsScale in the GLB). Bone names lose the
// "mixamorig" prefix here ("mixamorigHips" → "Hips"), the same names as the Kenney body, so the
// ragdolls (data/physics.json → ragdoll.parts), hands and everything else work unchanged.
//
// Settings: data/people.json → mixamo. Files stream in after the start (data/streaming.json);
// until a body has arrived, people who would get it keep the Kenney body.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const PREFIX = /^mixamorig\d*/;

export class MixamoBodies {
  /**
   * @param {object} game
   * @param {object} cfg  data/people.json → mixamo
   */
  constructor(game, cfg) {
    this.game = game;
    this.cfg = cfg;
    /** id → prepared body, or null while it loads */
    this.bodies = new Map();
    this.source = null; // Shoumik's clips by name
    this.state = 'wait';
  }

  /** Called a few times a second; prepares every body that has streamed in. */
  poll() {
    if (!this.cfg?.enabled || this.state === 'failed') return;
    const st = this.game.streamer?.started;
    if (!st) return;
    if (!this.source) {
      if (this.state === 'wait' && st.get('model.player.glb') === 'done') {
        this.state = 'loading';
        this.game.assets.load('model.player.glb').then((g) => {
          this.source = new Map((g.userData.animations || []).map((c) => [c.name, c]));
          this.state = 'ready';
        }).catch((err) => { this.state = 'failed'; console.warn('mixamo bodies:', err.message); });
      }
      return;
    }
    for (const id of this.cfg.ids) {
      if (this.bodies.has(id)) continue;
      const assetId = `model.people.mixamo.${id}`;
      if (st.get(assetId) !== 'done') continue;
      this.bodies.set(id, null); // loading
      this.game.assets.load(assetId)
        .then((rig) => this.bodies.set(id, this.prepare(rig)))
        .catch((err) => console.warn(`mixamo body ${id}:`, err.message));
    }
  }

  /** Rename bones, one Lambert material, a culling sphere, and Shoumik's clips fitted to this body. */
  prepare(rig) {
    let hipsScale = 1;
    let mesh = null;
    rig.traverse((o) => {
      if (o.userData.hipsScale) hipsScale = o.userData.hipsScale;
      if (o.isBone) o.name = o.name.replace(PREFIX, '');
      if (o.isSkinnedMesh && !mesh) mesh = o;
    });
    if (!mesh) throw new Error('no skinned mesh');
    const src = [].concat(mesh.material)[0];
    // Lambert like the Kenney people (cheaper than the file's Standard material).
    const material = new THREE.MeshLambertMaterial({ map: src.map, alphaTest: src.alphaTest || 0.5 });
    mesh.material = material;
    // Skinned meshes are culled with a fixed sphere: the T-pose box, generously enlarged.
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    const sphere = new THREE.Sphere(box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()).length() * 0.75);
    // Auto-rigged bodies (citizens, police woman: tools/people-kit/autorig.js) have no finger
    // bones: their clips drop those tracks (no binding warnings, less work per frame).
    const boneNames = new Set();
    rig.traverse((o) => { if (o.isBone) boneNames.add(o.name); });
    const clips = new Map();
    for (const [game, from] of Object.entries(this.cfg.clipMap)) {
      const c = this.source.get(from);
      if (c) clips.set(game, this.fit(c, game, hipsScale, boneNames));
    }
    return { rig, clips, material, sphere };
  }

  /** A copy of one of Shoumik's clips for a body: bone names without prefix, hips height scaled. */
  fit(clip, name, hipsScale, boneNames) {
    const tracks = clip.tracks.filter((t) => !boneNames || boneNames.has(t.name.replace(PREFIX, '').split('.')[0])).map((t) => {
      const nt = t.clone();
      nt.name = t.name.replace(PREFIX, '');
      if (nt.name === 'Hips.position') for (let i = 0; i < nt.values.length; i++) nt.values[i] *= hipsScale;
      return nt;
    });
    return new THREE.AnimationClip(name, clip.duration, tracks);
  }

  /**
   * Which body person p gets: a Mixamo id, or null = the painted Kenney body. Decided once per
   * person (p.realBody) from its archetype's realBodies; people carrying something (hotel
   * waiters' trays) always keep the Kenney body, whose clips have the carry poses.
   */
  kindFor(p) {
    if (!this.cfg?.enabled) return null;
    if (p.realBody === undefined) {
      const pick = (list) => list[Math.floor(Math.random() * list.length)];
      // 2026-12-04: the owner's citizen pack draws most people (cfg.citizens.share of everyone
      // whose archetype allows it), picked by sex; the rest keep their archetype's realBodies.
      const C = this.cfg.citizens;
      const list = C && p.look.citizens && !p.carryObject ? C[p.look.desc?.sex] || C.m : null;
      if (list?.length && Math.random() < (C.share ?? 0)) p.realBody = pick(list);
      else {
        const rb = p.look.bodies;
        const ok = rb && !p.carryObject && Math.random() < (rb.share ?? 0);
        p.realBody = ok ? pick(rb.ids) : null;
      }
    }
    const id = p.realBody;
    return id && this.bodies.get(id) ? id : null;
  }

  /** A fresh animated copy of body id for a RealPeople slot. */
  makeSlotParts(id) {
    const b = this.bodies.get(id);
    const root = SkeletonUtils.clone(b.rig);
    root.name = `real-person-${id}`;
    let body = null;
    root.traverse((o) => { if (o.isSkinnedMesh && !body) body = o; });
    body.material = b.material.clone(); // own copy: the dead fade out one by one (setOpacity)
    body.boundingSphere = b.sphere;
    return { root, body, clips: b.clips };
  }

  report() {
    return { state: this.state, bodies: [...this.bodies].filter(([, b]) => b).map(([id]) => id) };
  }

  dispose() {
    for (const b of this.bodies.values()) b?.material.dispose();
    this.bodies.clear();
  }
}
