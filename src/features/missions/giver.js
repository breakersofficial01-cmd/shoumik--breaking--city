// Mission start points (Roadmap 4 M1): one gold ring per mission at its giver place (grey while
// it is locked by lessons), a map / minimap pin (❗ open, 🔒 locked), and "is Shoumik standing or
// driving in one?". All hidden while a mission runs. Missions are optional: a ring is only a
// place to start one, it never blocks anything.

import { makeRing } from './markers.js';
import { spotPosition } from './places.js';

export function createGivers(game, settings, missions, statusOf) {
  const cfg = settings.markers.giver;
  const mapCfg = settings.map;
  const radius = settings.radius?.giver ?? 3.4;
  const list = [];
  let hidden = false;

  for (const mission of missions) {
    const pos = spotPosition(game.world, mission.giver, settings);
    if (!pos) continue;
    list.push({ mission, x: pos.x, z: pos.z, y: game.world.heightAt(pos.x, pos.z), ring: null, locked: null });
  }

  /** (Re)make each ring in the colour of its status; send the map pins. */
  function refresh() {
    for (const g of list) {
      const st = statusOf(g.mission);
      g.status = st;
      const locked = st.state === 'locked';
      if (g.locked !== locked) {
        g.ring?.dispose();
        g.ring = makeRing(game.scene, cfg, locked ? { color: cfg.lockedColor, color2: cfg.lockedColor } : {});
        g.ring.place(g.x, g.y, g.z);
        g.locked = locked;
      }
    }
    publish();
  }

  function publish() {
    const points = hidden ? [] : list.map((g) => ({
      id: g.mission.id,
      x: g.x,
      z: g.z,
      color: g.locked ? mapCfg.lockedColor : mapCfg.giverColor,
      icon: g.locked ? mapCfg.lockedIcon : mapCfg.giverIcon,
      label: g.mission.title,
      group: 'missions',
      big: true,
      routeable: true,
    }));
    game.events.emit('map:blips', { id: 'missions', points });
  }

  return {
    list,
    refresh,
    publish,
    /** Hide every ring + pin while a mission runs (and show them again after). */
    setHidden(on) {
      if (hidden === on) return;
      hidden = on;
      if (on) for (const g of list) g.ring?.hide();
      publish();
    },
    /** Animate the rings; returns the giver Shoumik is inside (or null). */
    update(time, px, pz) {
      if (hidden) return null;
      let inside = null;
      for (const g of list) {
        const d = g.ring ? g.ring.animate(time, px, pz) : Infinity;
        if (d <= radius && (!inside || d < inside.d)) inside = { giver: g, d };
      }
      return inside?.giver || null;
    },
    dispose() {
      for (const g of list) g.ring?.dispose();
      list.length = 0;
      game.events.emit('map:blips', { id: 'missions', points: [] });
    },
  };
}
