// Feature: radio (Session 7; real songs added 2026-12-02 from the owner's radio.js).
// Every vehicle with a radio plays one of the stations while Shoumik is inside: cars, CNGs, buses,
// bikes, boats, helicopters and planes (not the types/styles in data/radio.json → noRadio, e.g.
// rickshaw, bicycle, the rowing nouka).
//
// A station plays real song files when it lists `songs` (files in its `folder`, e.g. audio/radio/)
// or `tracks` (asset ids from data/assets.json) — see ./songs.js: streamed, fade in/out, the same
// song continues on the next ride, tap the banner at the top to skip a song. A station with no
// playable songs uses the code-made music (./music.js) instead.
// The DJ "talks" now and then: a line in Bangla or English (game language) at the top of the screen.
// R key / the 📻 touch button (only shown while driving) = next station → … → off.
// The chosen station is saved (save.data.settings.radio, -1 = off).
//
// Listens: vehicle|boat|heli|plane:entered / :exited, input:radio, radio:set, game:paused
// Sends:   radio:changed { station } (-1 = off), radio:available { on }

import { pickName, t } from '../../ui/i18n.js';
import { RadioMusic } from './music.js';
import { SongPlayer } from './songs.js';

// Every way of getting into something that drives / sails / flies. kind → the data file its types are in.
const KINDS = { vehicle: 'vehicles', boat: 'boats', heli: 'helicopters', plane: 'planes' };

let game = null;
let cfg = null;
let offs = [];
let banner = null;
let bannerTimer = null;
let music = null;      // RadioMusic (code-made) while it plays
let out = null;        // GainNode of the code-made music playing now
let songs = null;      // SongPlayer (made on the first ride that needs it)
let playingSongs = false;
const failed = new Set(); // station ids whose song files all failed → code-made music this session
let inRadioVehicle = false;
let djIn = 0;
const rand = ([a, b]) => a + Math.random() * (b - a);

const station = () => game.save.data.settings.radio ?? 0;

/** Banner at the top. With `skip`, it shows ⏭ and a tap plays the next song. */
function show(text, skip = false) {
  banner.innerHTML = '';
  const icon = document.createElement('b');
  icon.textContent = '📻 ';
  const span = document.createElement('span');
  span.textContent = text;
  banner.append(icon, span);
  if (skip) {
    const next = document.createElement('b');
    next.textContent = '  ⏭';
    banner.append(next);
  }
  banner.classList.toggle('skip', skip);
  banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => banner.classList.remove('show'), cfg.djShowSeconds * 1000);
}

/** The station's song files: `songs` (in its folder) + `tracks` (asset ids), only those with a file. */
function songList(st) {
  const list = (st.songs || []).map((s, i) => ({ id: `sound.radio.${st.id}.${i}`, title: s.title, credit: s.credit }));
  for (const id of st.tracks || []) list.push({ id, title: id.split('.').pop(), credit: '' });
  return list.map((s) => ({ ...s, url: game.assets.url(s.id) })).filter((s) => s.url);
}

function songText(st, song) {
  const credit = song.credit ? ` · ${song.credit}` : '';
  return `${pickName(st.name)} — ${song.title}${credit}`;
}

function stopMusic() {
  music?.stop();
  music = null;
  if (out) {
    const o = out;
    o.gain.setTargetAtTime(0, game.audio.ctx.currentTime, 0.15);
    setTimeout(() => o.disconnect(), 800);
    out = null;
  }
  songs?.stop();
  playingSongs = false;
}

function startMusic() {
  stopMusic();
  const st = cfg.stations[station()];
  const ctx = game.audio?.ensure();
  if (!st || !ctx) return;
  djIn = rand(cfg.djEverySeconds) * 0.5;
  const list = failed.has(st.id) ? [] : songList(st);
  if (list.length) {
    if (!songs) {
      songs = new SongPlayer(ctx, game.audio.bus('music'), { fadeSeconds: cfg.fadeSeconds });
      songs.onSong = (song) => { if (inRadioVehicle && song) show(songText(cfg.stations[station()], song), true); };
      songs.onFail = () => { failed.add(songs.station); if (inRadioVehicle) startMusic(); };
    }
    playingSongs = true;
    songs.play(st.id, list);
    return;
  }
  out = ctx.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(1, ctx.currentTime, 0.3);
  out.connect(game.audio.bus('music'));
  music = new RadioMusic(ctx, out, st, game.audio.noise);
}

/** Station name (code-made music) or "station — song" (songs show it themselves via onSong). */
function announce() {
  const st = cfg.stations[station()];
  if (!st) show(t('radio.off'));
  else if (!playingSongs) show(pickName(st.name));
}

function setStation(i) {
  game.save.data.settings.radio = i;
  if (inRadioVehicle) {
    if (i >= 0) startMusic(); else stopMusic();
    announce();
  }
  game.events.emit('radio:changed', { station: i });
}

function hasRadio(kind, type) {
  const T = game.config.get(KINDS[kind])?.types?.[type];
  if (!T) return false;
  return !cfg.noRadio.includes(type) && !cfg.noRadio.includes(T.style);
}

function entered(kind, type) {
  inRadioVehicle = hasRadio(kind, type);
  game.events.emit('radio:available', { on: inRadioVehicle });
  if (!inRadioVehicle) return;
  if (station() >= 0) startMusic();
  announce();
}

function exited() {
  inRadioVehicle = false;
  game.events.emit('radio:available', { on: false });
  stopMusic();
  banner.classList.remove('show');
}

export default {
  id: 'radio',

  init(g) {
    game = g;
    cfg = g.config.get('radio');
    // Register each station's song files with the asset registry (CLAUDE.md rule 5).
    for (const st of cfg.stations) {
      (st.songs || []).forEach((s, i) => {
        if (s.file) g.assets.define(`sound.radio.${st.id}.${i}`, { type: 'sound', url: (st.folder || '') + s.file });
      });
    }
    banner = document.createElement('div');
    banner.className = 'radio-banner';
    // Tap the banner = next song (only while a station with songs plays — see .skip in vibe.css).
    banner.addEventListener('pointerdown', (e) => {
      if (!playingSongs || !inRadioVehicle) return;
      e.stopPropagation();
      songs.next();
    });
    g.ui.appendChild(banner);
    offs = [];
    for (const kind of Object.keys(KINDS)) {
      offs.push(g.events.on(`${kind}:entered`, ({ type }) => entered(kind, type)));
      offs.push(g.events.on(`${kind}:exited`, exited));
    }
    offs.push(
      g.events.on('input:radio', () => {
        if (!inRadioVehicle) return;
        const n = cfg.stations.length;
        const cur = station();
        setStation(cur + 1 >= n ? -1 : cur + 1);
      }),
      g.events.on('radio:set', ({ station: i }) => setStation(i)),
      g.events.on('game:paused', ({ paused }) => songs?.setPaused(paused)),
    );
  },

  update(dt) {
    if ((!music && !playingSongs) || !inRadioVehicle) return;
    djIn -= dt;
    if (djIn <= 0) {
      djIn = rand(cfg.djEverySeconds);
      const st = cfg.stations[station()];
      const line = st?.dj?.[Math.floor(Math.random() * st.dj.length)];
      if (line) show(`${pickName(st.name)} — ${pickName(line)}`, playingSongs);
    }
  },

  dispose() {
    offs.forEach((off) => off());
    offs = [];
    stopMusic();
    songs?.dispose();
    songs = null;
    clearTimeout(bannerTimer);
    banner?.remove();
  },
};
