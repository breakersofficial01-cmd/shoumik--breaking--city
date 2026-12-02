// Real song files for the vehicle radio (owner request 2026-12-02, based on the owner's radio.js).
//
// One <audio> element streams the mp3 (it is NOT decoded whole into memory — a 4-minute song
// decoded would be ~80 MB, too much for a 4 GB phone). The element is routed into Web Audio
// (game.audio → 'music' bus), so the Settings "Music & radio" slider, sound on/off, pause and the
// villa TV ducking all apply to it.
//
// Behaviour (from the owner's radio.js):
//   • random first song, like tuning in to a live station
//   • fade in when Shoumik gets in, fade out + pause when he gets out
//   • the same song continues from where it stopped on the next ride (per station)
//   • next song when one ends; next() = next song now (tap the radio banner)
// If a file is missing or cannot play it is skipped; if NO song of a station plays, onFail() is
// called and the radio falls back to its code-made music.

import { log } from '../../core/debug.js';

export class SongPlayer {
  /**
   * @param {AudioContext} ctx
   * @param {AudioNode} dest       where the sound goes (the music bus)
   * @param {{fadeSeconds:number}} opts
   */
  constructor(ctx, dest, { fadeSeconds }) {
    this.ctx = ctx;
    this.fade = fadeSeconds;
    this.el = new Audio();
    this.el.preload = 'none'; // nothing is downloaded before the first ride
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    ctx.createMediaElementSource(this.el).connect(this.gain).connect(dest);
    this.station = null;      // id of the station whose songs are loaded
    this.songs = [];          // [{ url, title, credit }]
    this.index = 0;
    this.memory = new Map();  // station id -> { index, time }: resume where we left off
    this.on = false;
    this.failedInARow = 0;
    this.onSong = null;       // (song) => void   — a new song started (show its name)
    this.onFail = null;       // () => void       — no song of this station can play
    this.pauseTimer = null;
    this.el.addEventListener('ended', () => this.next());
    this.el.addEventListener('playing', () => { this.failedInARow = 0; });
    this.el.addEventListener('error', () => {
      if (!this.el.getAttribute('src')) return; // dispose() cleared it
      log.warn(`radio: song could not be played: ${this.song?.url}`);
      if (++this.failedInARow >= this.songs.length) { this.stop(); this.onFail?.(); }
      else this.next();
    });
  }

  get song() { return this.songs[this.index] || null; }

  /** Start (or resume) a station's songs with a fade-in. */
  play(stationId, songs) {
    clearTimeout(this.pauseTimer);
    if (this.station !== stationId) {
      this.remember();
      this.station = stationId;
      this.songs = songs;
      this.failedInARow = 0;
      const m = this.memory.get(stationId);
      this.index = m ? m.index % songs.length : Math.floor(Math.random() * songs.length);
      this.load(m?.time || 0);
    }
    this.on = true;
    this.start();
    this.fadeTo(1);
    this.onSong?.(this.song);
  }

  /** Fade out, then pause. The song resumes on the next play() of the same station. */
  stop() {
    if (!this.on) return;
    this.on = false;
    this.fadeTo(0);
    clearTimeout(this.pauseTimer);
    this.pauseTimer = setTimeout(() => { this.el.pause(); this.remember(); }, this.fade * 1500);
  }

  /** Next song now (end of a song, or the player tapped the banner). */
  next() {
    if (!this.songs.length) return;
    this.index = (this.index + 1) % this.songs.length;
    this.load(0);
    if (this.on) { this.start(); this.onSong?.(this.song); }
  }

  /** The game is paused: pause the file too (the suspended audio context alone would let it run on). */
  setPaused(paused) {
    if (paused) this.el.pause();
    else if (this.on) this.start();
  }

  dispose() {
    clearTimeout(this.pauseTimer);
    this.el.pause();
    this.el.removeAttribute('src');
    this.gain.disconnect();
  }

  // ---- internals ----

  load(time) {
    this.el.src = this.song.url;
    this.el.load();
    if (time > 0) {
      const seek = () => { try { this.el.currentTime = time; } catch { /* not seekable */ } };
      this.el.addEventListener('loadedmetadata', seek, { once: true });
    }
  }

  start() {
    // play() can be refused on some phones when it was not caused by a tap — retry on the next tap.
    this.el.play().catch(() => {
      window.addEventListener('pointerdown', () => { if (this.on) this.el.play().catch(() => {}); }, { once: true });
    });
  }

  remember() {
    if (this.station) this.memory.set(this.station, { index: this.index, time: this.el.currentTime || 0 });
  }

  fadeTo(target) {
    const g = this.gain.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(target, now, this.fade / 3); // ~95% there after fadeSeconds
  }
}
