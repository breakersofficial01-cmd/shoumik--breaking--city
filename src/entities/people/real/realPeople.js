// Real 3D people (Roadmap 2 S5): the people nearest to Shoumik are drawn with the rigged,
// animated model assets/people/people.glb (Kenney body + Mixamo clips, tools/people-kit)
// instead of the code-built instanced shapes. Owned by the shared Crowd (crowd.js), so every
// feature that adds people to the crowd — pedestrians, hotspot dancers, police on foot,
// carjacked drivers, hotel staff and guests — gets real people with NO changes of its own.
//
// How a person becomes real: Crowd.update() calls update(dt, people) every frame. A few times a
// second the nearest `count` people (data/people.json, per quality) that have an Animator are
// given a SLOT: a cloned skinned body + one skinned attachment mesh (attachments.js) + an
// AnimationMixer. The crowd then skips their code-built parts. The Animator stays the brain:
// its speed / action / fade decide which clip plays (walk, run, sit, dance, fall, cower...).
// Hotel waiters set person.carryObject (their tray): it is put between the hands each frame.
//
// Low quality: count 0 → nobody is real. Nothing is downloaded on Low (data/streaming.json).
//
// Two kinds of body (2026-12-02): 'kenney' = the painted body above (Dhaka clothes), or one of the
// owner's Mixamo characters (mixamoBodies.js) for archetypes that list realBodies. A slot keeps
// its kind; slot.clips holds the clips that fit its body.

import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { SkinPainter } from './skinPainter.js';
import { measureBody, buildAttachments } from './attachments.js';
import { fixHips } from './hipsFix.js';
import { MixamoBodies } from './mixamoBodies.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class RealPeople {
  /**
   * @param {object} game
   * @param {object} cfg  data/people.json
   * @param {THREE.Object3D} rig  model.people (gltf scene, userData.animations = clips)
   * @param {HTMLImageElement} skins  image.people.skins
   */
  constructor(game, cfg, rig, skins) {
    this.game = game;
    this.cfg = cfg;
    this.rig = rig;
    this.clips = new Map((rig.userData.animations || []).map((c) => [c.name, c]));
    let body = null;
    rig.traverse((o) => { if (o.isSkinnedMesh && !body) body = o; });
    this.M = measureBody(body, cfg.modelHeight);
    this.painter = new SkinPainter(skins, cfg);
    this.blank = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1);
    this.blank.needsUpdate = true;
    this.attachMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.group = new THREE.Group();
    this.group.name = 'real-people';
    game.scene.add(this.group);
    /** @type {Array<object>} */
    this.slots = [];
    this.timer = 0;
    this.frame = 0;
    this.painted = 0;
    this.mix = new MixamoBodies(game, cfg.mixamo);
    // The crowd body's clips lost their hips motion when packed: copy it from Shoumik's clips so the
    // dead and the knocked-down really lie on the ground (2026-12-03, ./hipsFix.js).
    if (cfg.hipsFrom) {
      game.assets.load('model.player.glb').then((g) => {
        const src = new Map((g.userData.animations || []).map((c) => [c.name, c]));
        for (const name of fixHips(this.clips, src, cfg.hipsFrom)) {
          for (const s of this.slots) if (s.clips === this.clips) s.actions.delete(name); // re-made from the new clip
        }
      }).catch((err) => console.warn('crowd hips fix:', err.message));
    }
  }

  /** How many real people at once on the current quality. */
  get count() { return this.cfg.count[this.game.qualityName] ?? 0; }

  /** A new slot for body kind 'kenney' or a Mixamo id. */
  makeSlot(kind = 'kenney') {
    if (kind !== 'kenney') {
      const { root, body, clips } = this.mix.makeSlotParts(kind);
      const extra = new THREE.SkinnedMesh(new THREE.BufferGeometry(), this.attachMaterial);
      extra.bind(body.skeleton, body.bindMatrix);
      extra.visible = false;
      root.add(extra);
      return this.addSlot({ kind, clips, root, body, extra });
    }
    const root = SkeletonUtils.clone(this.rig);
    root.name = 'real-person';
    let body = null;
    root.traverse((o) => { if (o.isSkinnedMesh && !body) body = o; });
    body.material = new THREE.MeshLambertMaterial({ map: this.blank });
    // Skinned: a fixed, generous sphere around the T-pose (in geometry units, see measureBody).
    const k = this.M.k;
    body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, this.M.floor + 0.9 * k, 0), 1.5 * k);
    const extra = new THREE.SkinnedMesh(new THREE.BufferGeometry(), this.attachMaterial);
    extra.name = 'real-person-extras';
    extra.bind(body.skeleton, body.bindMatrix);
    extra.boundingSphere = body.boundingSphere;
    extra.visible = false;
    root.add(extra);
    const head = body.skeleton.getBoneByName('Head');
    if (head) head.scale.setScalar(this.cfg.headScale);
    return this.addSlot({ kind, clips: this.clips, root, body, extra });
  }

  addSlot(slot) {
    const { root, body } = slot;
    Object.assign(slot, {
      hands: [body.skeleton.getBoneByName('LeftHand'), body.skeleton.getBoneByName('RightHand')],
      mixer: new THREE.AnimationMixer(root),
      actions: new Map(),
      person: null, cur: null, curAct: null, skip: 0,
    });
    root.visible = false;
    this.group.add(root);
    this.slots.push(slot);
    return slot;
  }

  action(slot, name) {
    let a = slot.actions.get(name);
    if (!a) {
      const clip = slot.clips.get(name);
      if (!clip) return null;
      a = slot.mixer.clipAction(clip);
      slot.actions.set(name, a);
    }
    return a;
  }

  /** Give person p the free slot s. */
  attach(s, p) {
    const d = p.look.desc;
    s.person = p;
    p.real = s;
    const kenney = s.kind === 'kenney';
    if (kenney) s.body.material.map = this.painter.get(d);
    const g = kenney ? buildAttachments(d, this.M, this.cfg) : null; // Mixamo bodies are dressed
    s.extra.geometry.dispose();
    s.extra.geometry = g || new THREE.BufferGeometry();
    s.extra.visible = !!g;
    s.root.scale.setScalar((p.look.scale || 1) * (kenney ? this.cfg.heightScale : this.cfg.mixamo.heightScale));
    const noShadow = !this.cfg.shadows[this.game.qualityName];
    s.body.userData.noCastShadow = noShadow;
    s.extra.userData.noCastShadow = noShadow;
    s.mixer.stopAllAction();
    s.cur = null;
    s.curAct = null;
    s.from = null;
    this.setOpacity(s, 1);
  }

  release(s) {
    if (!s.person) return;
    if (s.kind === 'kenney') this.painter.release(s.person.look.desc);
    s.person.real = null;
    s.person = null;
    s.root.visible = false;
    s.mixer.stopAllAction();
    s.extra.geometry.dispose();
    s.extra.geometry = new THREE.BufferGeometry();
    s.extra.visible = false;
    s.from = null;
    this.setOpacity(s, 1);
  }

  /** Choose who is real now: the nearest people with an Animator, within the quality's distance. */
  assign(people, focus) {
    const n = this.count;
    const q = this.game.qualityName;
    const dist = this.cfg.distance[q] ?? 0;
    const cand = [];
    if (n > 0) {
      for (const p of people) {
        if (!p.anim || !p.look.desc || !p.visible) continue;
        const d = Math.hypot(p.x - focus.x, p.z - focus.z);
        const limit = (p.real ? dist * this.cfg.keepFactor : dist) * (p.carryObject ? 2 : 1);
        // A ragdoll (Jolt extras) keeps its body whatever happens.
        if (p.ragdoll) { cand.push([-1, p]); continue; }
        // Already real: keep (no flicker). Carrying something (hotel waiters): always first.
        if (d < limit) cand.push([(p.real ? d * 0.85 : d) * (p.carryObject ? 0.3 : 1), p]);
      }
      cand.sort((a, b) => a[0] - b[0]);
    }
    const chosen = new Set(cand.slice(0, n).map((c) => c[1]));
    for (const s of this.slots) if (s.person && !chosen.has(s.person)) this.release(s);
    this.painted = 0;
    for (const p of chosen) {
      // A person drawn with the painted body while his Mixamo / citizen body was still
      // streaming in swaps to it once it has arrived (2026-12-04; not while lying as a ragdoll).
      if (p.real && p.real.kind === 'kenney' && !p.ragdoll && p.realBody && this.mix.bodies.get(p.realBody)) this.release(p.real);
      if (p.real) continue;
      const kind = this.mix.kindFor(p) || 'kenney';
      if (kind === 'kenney') {
        if (!this.painter.has(p.look.desc) && this.painted >= this.cfg.paintPerFrame) continue; // next time
        if (!this.painter.has(p.look.desc)) this.painted++;
      }
      const s = this.freeSlot(kind, n);
      if (!s) continue;
      this.attach(s, p);
    }
  }

  /**
   * A free slot of this body kind: an idle one, a new one (up to n slots), or an idle slot of
   * another kind thrown away to make room.
   */
  freeSlot(kind, n) {
    const same = this.slots.find((x) => !x.person && x.kind === kind);
    if (same) return same;
    if (this.slots.length >= n) {
      const other = this.slots.find((x) => !x.person);
      if (!other) return null;
      this.dropSlot(other);
    }
    return this.makeSlot(kind);
  }

  dropSlot(s) {
    s.mixer.stopAllAction();
    s.root.removeFromParent();
    s.body.material.dispose();
    s.extra.geometry.dispose();
    s.fadeExtra?.dispose();
    this.slots.splice(this.slots.indexOf(s), 1);
  }

  /**
   * Remember the pose the bones have NOW (a ragdoll lying on the ground) and blend from it into
   * whatever the animations do next over `seconds` (2026-12-01: getting up after a car hit).
   */
  blendFromPose(s, seconds) {
    const bones = s.body.skeleton.bones.map((b) => [b, b.quaternion.clone(), b.position.clone()]);
    s.from = { bones, t: 0, dur: Math.max(0.05, seconds) };
  }

  /** person.opacity < 1 fades the 3D body out (the dead after a car hit, 2026-12-01). */
  setOpacity(s, a) {
    if (a >= 1 && !s.fading) return;
    if (!s.fadeExtra) s.fadeExtra = this.attachMaterial.clone();
    const on = a < 1;
    s.fading = on;
    for (const m of [s.body.material, s.fadeExtra]) {
      m.transparent = on;
      m.opacity = on ? Math.max(0, a) : 1;
      m.depthWrite = !on;
    }
    s.extra.material = on ? s.fadeExtra : this.attachMaterial;
  }

  /** Which clip this person should play now (from the Animator's state). */
  plan(s, p) {
    const an = p.anim;
    const C = s.kind === 'kenney' ? this.cfg.clips : this.cfg.mixamo.clips;
    const act = an.action;
    const map = act && !act.ending && act.w > 0.2 ? this.cfg.actions[act.name] : null;
    if (map) {
      const variants = map.variants;
      const name = variants ? variants[(act.ctx?.variant || 0) % variants.length] : map.clip;
      const clip = s.clips.get(name);
      let ts = map.speed ?? 1;
      if (!map.loop && !map.speed && act.duration && clip) ts = clamp(clip.duration / act.duration, 0.6, 2.5);
      return { name, loop: !!map.loop, hold: !!map.hold, ts, y: map.y || 0, act };
    }
    const speed = an.speed || 0;
    const carry = !!p.carryObject;
    if (an.move > 0.5 && speed > 0.3) {
      if (speed >= C.runFrom) return { name: C.run, loop: true, ts: clamp(speed / C.runSpeed, 0.6, 1.6), y: 0 };
      return { name: carry ? this.cfg.carry.walk : C.walk, loop: true, ts: clamp(speed / C.walkSpeed, 0.5, 1.8), y: 0 };
    }
    return { name: carry ? this.cfg.carry.idle : C.idle, loop: true, ts: 1, y: 0 };
  }

  /** Every frame (from Crowd.update). */
  update(dt, people) {
    this.frame++;
    const focus = this.game.player?.position || this.game.camera.position;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = this.cfg.assignSeconds;
      this.mix.poll();
      this.assign(people, focus);
    }
    const fade = this.cfg.fade;
    for (const s of this.slots) {
      const p = s.person;
      if (!p) continue;
      s.root.visible = p.visible;
      if (!p.visible) continue;
      this.setOpacity(s, p.opacity ?? 1);
      if (p.ragdoll) {
        // Jolt extras (src/features/physicsFx/ragdoll.js): the bones come from the ragdoll's pieces
        // instead of an animation; the root stays under the body (so it is not culled away).
        const a = p.ragdoll.anchor;
        s.root.position.set(a.x, a.y, a.z);
        s.root.rotation.set(0, p.heading, 0);
        s.root.updateMatrixWorld(true);
        p.ragdoll.apply();
        continue;
      }
      const want = this.plan(s, p);
      s.root.position.set(p.x, p.y + want.y, p.z);
      s.root.rotation.set(0, p.heading, 0);
      const restart = want.act && want.act !== s.curAct && !want.loop;
      if (!s.cur || s.cur.name !== want.name || restart) {
        const next = this.action(s, want.name);
        if (next) {
          const prev = s.cur && this.action(s, s.cur.name);
          next.reset();
          next.setLoop(want.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
          next.clampWhenFinished = !want.loop;
          next.play();
          if (prev && prev !== next) next.crossFadeFrom(prev, fade, false);
          else next.fadeIn(s.cur ? fade : 0);
          if (want.loop && !s.cur) next.time = Math.random() * next.getClip().duration; // not in step
          if (want.ts < 0) next.time = next.getClip().duration; // played backwards (getUp = fall reversed)
        }
        s.cur = want;
        s.curAct = want.act || null;
      }
      const a = this.action(s, want.name);
      if (a) a.timeScale = want.ts;
      // Far people animate every 2nd frame (half the work, still smooth enough).
      const far = Math.hypot(p.x - focus.x, p.z - focus.z) > this.cfg.farUpdate;
      s.skip += dt;
      if (!far || (this.frame & 1) === 0) { s.mixer.update(s.skip); s.skip = 0; }
      if (s.from) {
        // Blend out of a remembered pose (a ragdoll that gets up) into the animation.
        s.from.t += dt;
        const w = Math.min(1, s.from.t / s.from.dur), e = w * w * (3 - 2 * w);
        for (const [b, q, pos] of s.from.bones) { b.quaternion.slerpQuaternions(q, b.quaternion, e); b.position.lerpVectors(pos, b.position, e); }
        if (w >= 1) s.from = null;
      }
      if (p.carryObject) {
        s.root.updateMatrixWorld(true);
        s.hands[0].getWorldPosition(_a);
        s.hands[1].getWorldPosition(_b);
        p.carryObject.position.set((_a.x + _b.x) / 2, (_a.y + _b.y) / 2 + this.cfg.carry.trayLift, (_a.z + _b.z) / 2);
        p.carryObject.rotation.y = p.heading;
      }
    }
  }

  /** Debug / tests: who is real. */
  report() {
    const kinds = {};
    for (const s of this.slots) if (s.person) kinds[s.kind] = (kinds[s.kind] || 0) + 1;
    return { slots: this.slots.length, real: this.slots.filter((s) => s.person).length, textures: this.painter.cache.size, kinds, mixamo: this.mix.report() };
  }

  dispose() {
    for (const s of this.slots) {
      if (s.person) s.person.real = null;
      s.mixer.stopAllAction();
      s.body.material.dispose();
      s.extra.geometry.dispose();
      s.fadeExtra?.dispose();
    }
    this.slots = [];
    this.mix.dispose();
    this.painter.dispose();
    this.blank.dispose();
    this.attachMaterial.dispose();
    this.group.removeFromParent();
  }
}
