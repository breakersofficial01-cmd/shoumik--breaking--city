// Feature: player. Shoumik on foot — walking, running, sprinting, jumping, sliding along
// buildings. Publishes its state as game.player (other features read it; nobody imports
// this file). Numbers: data/player.json.
//
// Events sent:  player:spawned { x, z }   district:entered { district }
//               health:changed { value, max, delta }   armour:changed { value, max }
//               player:died { x, z, by }               health reached 0 (the jail feature takes over)
// Events heard: player:heal { amount | share | full }  (food stalls, sleeping at home)
//               player:hit { power }            punches, crashes (power × health.damagePerPower)
//               player:damage { amount, x?, z?, by?, indoor? }  bullets, fire, blasts (armour takes a share first;
//                 indoor = true also hurts him inside a building — the Police HQ fight)
//               player:armour { amount | full } body armour from the weapon shop
//               explosion { x, z, radius }      hurts him when he is on foot nearby
//               player:teleport { x, z, heading, deck? }  move him (after busted / wasted).
//                               Roadmap 2 S9: with `deck` { x0, z0, x1, z1, y } he stands on a raised
//                               floor (a helipad roof): game.player.deck; without it the deck is cleared.
//               player:revive {}                stand up again with full health
//               player:freeze { on }            hold him still (busted: hands up)
// Shared state other features write: game.player.weapon ({ id, type } from the weapons
// feature) and game.player.aimHeading (number = he faces that way while aiming, or null).
// game.player.hand.attach(object3D, grip) puts a weapon model in his right hand.
// Punches, dancing, outfits and animation requests live in ./actions.js (events listed there).
//
// Movement is relative to the camera: stick up = away from the camera.
//
// The model comes from the asset registry. On the qualities in data/player.json →
// model.glb.useOn it is the real rigged 3D Shoumik (`model.player.glb`, src/entities/shoumik/
// glbModel.js); otherwise, or if that file fails, `model.player`: a small factory object
// { create(outfit) } that builds the code-made Shoumik. His face photo for the code-made one is
// `texture.shoumik.face`, prepared from `image.shoumik.face`.

import { debugLine, log } from '../../core/debug.js';
import { ShoumikModel, makeShoumikDims } from '../../entities/shoumik/model.js';
import { GlbShoumikModel } from '../../entities/shoumik/glbModel.js';
import { makeFaceTexture } from '../../entities/shoumik/faceTexture.js';
import { Animator } from '../../entities/people/animator.js';
import { PlayerActions } from './actions.js';

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

let game = null;
let cfg = null;
let model = null;
let animator = null;
let actions = null;
let lastDistrict = null;

/** Live player state shared through game.player. */
const state = {
  position: { x: 0, y: 0, z: 0 },
  velocity: { x: 0, y: 0, z: 0 },
  heading: 0,          // radians; 0 faces +z (south), turning towards +x (east)
  speed: 0,            // ground speed, m/s
  grounded: true,
  deck: null,          // Roadmap 2 S9: raised floor he stands on { x0, z0, x1, z1, y, exit: { x, z }, solids? } (helipad roof;
                       // S11: a room of the interiors feature — solids = [{ x0, z0, x1, z1 }] furniture he bumps into)
  indoor: null,        // Roadmap 2 S11: { id, door: { x, z } } while inside a building (set by the interiors feature):
                       // he is safe there (no damage), cannot punch or shoot; police wait at `door`.
  mode: 'onFoot',      // 'vehicle' while entering / driving / riding (the vehicles feature places him)
  vehicle: null,       // the vehicle he is in, or null
  model: null,         // THREE.Group
  action: null,        // name of the animation he is doing (punch, dance…) or null
  outfit: null,        // id from data/outfits.json
  health: { value: 100, max: 100 },  // data/player.json → health; saved in save.data.health
  armour: { value: 0, max: 100 },    // data/combat.json → player.armourMax; saved in save.data.armour
  dead: false,         // health reached 0 (until player:revive)
  frozen: false,       // held still by player:freeze (busted)
  weapon: null,        // { id, type } set by the weapons feature (null = fists)
  aimHeading: null,    // set by the weapons feature while aiming
  hand: null,          // { attach(obj, grip), clear() } — the model's right hand
};

let offs = [];

function setHealth(value) {
  const h = state.health;
  const next = Math.max(0, Math.min(h.max, Math.round(value)));
  if (next === h.value) return;
  const delta = next - h.value;
  h.value = next;
  game.save.data.health = next >= h.max ? null : next;
  game.events.emit('health:changed', { value: next, max: h.max, delta });
}

function setArmour(value) {
  const a = state.armour;
  const next = Math.max(0, Math.min(a.max, Math.round(value)));
  if (next === a.value) return;
  a.value = next;
  game.save.data.armour = next;
  game.events.emit('armour:changed', { value: next, max: a.max });
}

/** Lose health (armour takes its share first). Reaching 0 = he dies once. */
function hurt(amount, by = null, x = null, z = null, indoor = false) {
  // S11: nothing from the street reaches him inside a building; only damage from inside the room
  // itself (indoor = true: the Police HQ officers shooting back, src/features/interiors/hqFight.js).
  if (state.dead || !(amount > 0) || (state.indoor && !indoor)) return;
  const share = game.config.get('combat').player.armourShare;
  const soak = Math.min(state.armour.value, amount * share);
  if (soak > 0) setArmour(state.armour.value - soak);
  setHealth(state.health.value - (amount - soak));
  if (state.health.value <= 0) die(by);
}

function die(by) {
  state.dead = true;
  state.velocity.x = state.velocity.z = 0;
  game.events.emit('player:action', { name: 'down' }); // 'down' holds its last frame
  game.events.emit('player:died', { x: state.position.x, z: state.position.z, by });
}

function spawnPoint() {
  const L = game.world.layout;
  const s = cfg.spawn;
  const c = L.crossingCentre(s.col, s.row);
  // Stand on the sidewalk corner next to the crossing, not in the middle of the road.
  const off = L.W / 2 + 1.6;
  return { x: c.x + off, z: c.z + off, heading: s.heading };
}

/** Roadmap 2 S11: push a circle out of a rectangle (furniture in a room deck). */
function pushOut(pos, s, r) {
  const cx = Math.max(s.x0, Math.min(s.x1, pos.x)), cz = Math.max(s.z0, Math.min(s.z1, pos.z));
  const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
  if (d >= r) return;
  if (d > 1e-6) { pos.x = cx + (dx / d) * r; pos.z = cz + (dz / d) * r; return; }
  // Centre inside the box: leave by the nearest side.
  const out = [[pos.x - s.x0 + r, -1, 0], [s.x1 - pos.x + r, 1, 0], [pos.z - s.z0 + r, 0, -1], [s.z1 - pos.z + r, 0, 1]].sort((a, b) => a[0] - b[0])[0];
  pos.x += out[1] * out[0];
  pos.z += out[2] * out[0];
}

/** Ground under him: the deck he stands on (helipad roof, Roadmap 2 S9) or the world's ground. */
function groundAt(x, z) {
  return state.deck ? state.deck.y : game.world.heightAt(x, z);
}

function placeAt(p) {
  state.deck = p.deck || null;
  state.position.x = p.x;
  state.position.z = p.z;
  state.position.y = groundAt(p.x, p.z);
  state.heading = p.heading ?? 0;
  state.velocity.x = state.velocity.y = state.velocity.z = 0;
}

/** The rigged 3D Shoumik on Medium/High (null = use the code-built one). */
async function loadRealModel(g) {
  const glb = cfg.model.glb;
  if (!glb || !glb.useOn.includes(g.qualityName) || !g.assets.url('model.player.glb')) return null;
  try {
    const rig = await g.assets.load('model.player.glb');
    return new GlbShoumikModel(rig, cfg.model, makeShoumikDims(cfg.model), animator);
  } catch (err) {
    log.warn('real 3D Shoumik not available, using the code-built one', err.message);
    return null;
  }
}

export default {
  id: 'player',

  async init(g) {
    game = g;
    cfg = g.config.get('player');
    // Face photo → small feathered texture (falls back to a plain beard/skin head).
    g.assets.registerDefault('texture.shoumik.face', async () => {
      try {
        return makeFaceTexture(await g.assets.load('image.shoumik.face'), { ...cfg.model.face, skin: cfg.model.skin });
      } catch (err) {
        log.warn('face texture not available', err.message);
        return null;
      }
    });
    g.assets.registerDefault('model.player', async () => {
      const face = await g.assets.load('texture.shoumik.face');
      return { create: (outfit) => new ShoumikModel(cfg.model, outfit, face) };
    });
    const factory = await g.assets.load('model.player');
    animator = new Animator(null, { crossAfter: cfg.animation.idleCrossAfterSeconds, runAt: cfg.animation.runAtSpeed });
    actions = new PlayerActions(g, cfg, state, animator, { setOutfit: (o) => model.setOutfit(o) });
    const outfit = actions.startOutfit();
    model = (await loadRealModel(g)) || factory.create(outfit);
    model.setOutfit?.(outfit);
    animator.dims = model.dims;
    state.hand = model.hand || null;
    state.outfit = outfit.id;
    state.model = model.group;
    g.scene.add(model.group);
    log.info(`Shoumik: ${Math.round(model.triangles)} triangles, outfit ${outfit.id}`);

    // Continue from the saved spot if it is still a free place, else the spawn point.
    const saved = g.save.data.player;
    const L = g.world.layout;
    const savedOk = saved && Number.isFinite(saved.x) && Number.isFinite(saved.z) &&
      L.pieceAt(saved.x, saved.z) && !g.world.collision.isBlocked(saved.x, saved.z, cfg.radius);
    // No usable saved spot: start at home (bought at the property office) or the spawn corner.
    const home = g.save.data.home;
    const homeOk = home && Number.isFinite(home.x) && Number.isFinite(home.z) && !g.world.collision.isBlocked(home.x, home.z, cfg.radius);
    placeAt(savedOk ? saved : homeOk ? home : spawnPoint());

    const hc = cfg.health;
    const cc = g.config.get('combat').player;
    // A saved 0 (closed the game while dead) comes back as full health.
    state.health = { value: Number.isFinite(g.save.data.health) && g.save.data.health > 0 ? Math.min(hc.max, g.save.data.health) : hc.max, max: hc.max };
    state.armour = { value: Math.min(cc.armourMax, g.save.data.armour || 0), max: cc.armourMax };
    state.dead = state.frozen = false;
    offs = [
      // Session 9: share = part of max health (health packs and clinics: 0.25 = 25%).
      g.events.on('player:heal', ({ amount = 0, full = false, share = 0 } = {}) => { if (!state.dead) setHealth(full ? hc.max : state.health.value + amount + share * hc.max); }),
      g.events.on('player:hit', ({ power = 1, by = null } = {}) => hurt(power * hc.damagePerPower, by)),
      g.events.on('player:damage', ({ amount = 0, by = null, x = null, z = null, indoor = false } = {}) => hurt(amount, by, x, z, indoor)),
      g.events.on('player:armour', ({ amount = 0, full = false } = {}) => setArmour(full ? state.armour.max : state.armour.value + amount)),
      g.events.on('explosion', ({ x, z, radius, by = null }) => {
        if (state.mode !== 'onFoot' || !Number.isFinite(x)) return;
        const d = Math.hypot(state.position.x - x, state.position.z - z);
        if (d < radius) hurt(cc.explosionDamage * (1 - d / radius), by, x, z);
      }),
      g.events.on('player:teleport', ({ x, z, heading = 0, deck = null }) => {
        placeAt({ x, z, heading, deck });
        g.cameraRig.setTarget(state, 'onFoot', true);
        this.syncModel();
      }),
      g.events.on('player:revive', () => {
        state.dead = false;
        state.frozen = false;
        setHealth(hc.max);
        animator.stop();
      }),
      g.events.on('player:freeze', ({ on }) => {
        state.frozen = !!on;
        state.velocity.x = state.velocity.z = 0;
      }),
    ];
    g.player = state;
    g.cameraRig.setTarget(state, 'onFoot', true);
    g.save.onBeforeSave((data) => {
      // On a helipad roof the game is saved as if he stood at the lift door downstairs.
      const at = state.deck?.exit || state.position;
      data.player = { x: +at.x.toFixed(2), z: +at.z.toFixed(2), heading: +state.heading.toFixed(3) };
    });
    this.syncModel();
    g.events.emit('player:spawned', { x: state.position.x, z: state.position.z });
  },

  /** Animate and place the model. */
  syncModel(dt = 0) {
    const p = state.position;
    const ground = state.mode === 'onFoot' ? groundAt(p.x, p.z) : game.world.heightAt(p.x, p.z);
    const walking = state.mode === 'onFoot';
    const pose = animator.update(dt, { speed: walking ? state.speed : 0, grounded: walking ? state.grounded : true, vy: state.velocity.y });
    model.update(p.x, p.y, p.z, state.heading, pose, ground, { dt, speed: walking ? state.speed : 0, vy: state.velocity.y, grips: walking ? null : state.grips });
  },

  update(dt) {
    if (state.mode !== 'onFoot') {
      // In a vehicle: somebody else moves him; just animate, draw and report districts.
      this.syncModel(dt);
      this.reportDistrict();
      return;
    }
    const { input, cameraRig, world } = game;
    const pos = state.position;
    const vel = state.velocity;

    // 1) Wanted speed from stick / keys, relative to the camera.
    const mx = input.move.x;
    const my = input.move.y;
    let amount = Math.min(1, Math.hypot(mx, my));
    const still = state.dead || state.frozen;
    actions.update(dt, input, amount > 0.01 && !still);
    if (actions.locked || still) amount = 0;
    let wantX = 0, wantZ = 0;
    if (amount > 0.01) {
      const f = cameraRig.forward();
      const r = cameraRig.right();
      const dx = f.x * my + r.x * mx;
      const dz = f.z * my + r.z * mx;
      const len = Math.hypot(dx, dz) || 1;
      const top = (input.held.sprint ? cfg.sprintSpeed : amount < cfg.walkStickThreshold ? cfg.walkSpeed : cfg.runSpeed) * actions.moveFactor;
      wantX = (dx / len) * top;
      wantZ = (dz / len) * top;
      // Turn to face where he is going (unless he is aiming: then he walks sideways).
      if (state.aimHeading == null) {
        const targetHeading = Math.atan2(dx, dz);
        state.heading = wrapAngle(state.heading + wrapAngle(targetHeading - state.heading) * Math.min(1, cfg.turnSpeed * dt));
      }
    }
    if (state.aimHeading != null && !still) {
      state.heading = wrapAngle(state.heading + wrapAngle(state.aimHeading - state.heading) * Math.min(1, cfg.turnSpeed * 1.6 * dt));
    }

    // 2) Accelerate / brake towards it.
    const rate = (amount > 0.01 ? cfg.acceleration : cfg.deceleration) * dt;
    const ddx = wantX - vel.x;
    const ddz = wantZ - vel.z;
    const dlen = Math.hypot(ddx, ddz);
    if (dlen <= rate || dlen < 1e-6) { vel.x = wantX; vel.z = wantZ; }
    else { vel.x += (ddx / dlen) * rate; vel.z += (ddz / dlen) * rate; }

    // 3) Move, then slide along anything solid.
    const beforeX = pos.x, beforeZ = pos.z;
    pos.x += vel.x * dt;
    pos.z += vel.z * dt;
    const deck = state.deck;
    if (deck) {
      // Roadmap 2 S9: on a raised deck (helipad roof) the street walls do not apply; stay on it.
      pos.x = Math.max(deck.x0 + cfg.radius, Math.min(deck.x1 - cfg.radius, pos.x));
      pos.z = Math.max(deck.z0 + cfg.radius, Math.min(deck.z1 - cfg.radius, pos.z));
      if (deck.solids) for (const s of deck.solids) pushOut(pos, s, cfg.radius); // S11: room furniture
    } else {
      world.collision.resolveCircle(pos, cfg.radius);
      if (world.collision.resolveDynamic(pos, cfg.radius, state)) world.collision.resolveCircle(pos, cfg.radius);
    }
    state.speed = dt > 0 ? Math.hypot(pos.x - beforeX, pos.z - beforeZ) / dt : 0;

    // 4) Jump + gravity; follow the ground (kerbs) smoothly.
    const ground = groundAt(pos.x, pos.z);
    if (state.grounded) {
      if (input.pressed.jump && !actions.locked && !still) {
        animator.stop();
        vel.y = cfg.jumpSpeed;
        state.grounded = false;
      } else {
        pos.y += (ground - pos.y) * Math.min(1, cfg.stepSmooth * dt);
      }
    }
    if (!state.grounded) {
      vel.y -= cfg.gravity * dt;
      pos.y += vel.y * dt;
      if (pos.y <= ground && vel.y <= 0) {
        pos.y = ground;
        vel.y = 0;
        state.grounded = true;
      }
    }

    this.syncModel(dt);

    // 5) Tell everyone when he walks into another district.
    const district = this.reportDistrict();
    debugLine('player', `pos ${pos.x.toFixed(0)}, ${pos.z.toFixed(0)}  ${district ? district.id : '-'}  ${state.speed.toFixed(1)} m/s`);
  },

  reportDistrict() {
    // Roadmap 2 S3: outside the city the countryside zone (fields, desert, beach…) is reported.
    const district = game.world.areaAt ? game.world.areaAt(state.position.x, state.position.z) : game.world.districtAt(state.position.x, state.position.z);
    if (district && district !== lastDistrict) {
      lastDistrict = district;
      game.events.emit('district:entered', { district });
    }
    return district;
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    actions?.dispose();
    model?.dispose();
    game.player = null;
    model = animator = actions = null;
  },
};
