// Small YouTube Data API v3 client for the villa TV (owner-approved 2026-12-01).
//
// Everything is read-only, uses the owner's browser key from data/villa.json → tv.apiKey
// (restricted in Google Cloud to the game's website) and returns plain video cards:
//     { id, title, channel, thumb, published }
// Costs (shared daily quota for ALL players, 10,000 units): search = 100, every list = 1.
// So: lists are cached for tv.cacheHours.list hours, searches for tv.cacheHours.search hours,
// and one phone may start at most tv.searchesPerDay new (uncached) searches per day.
// Errors come back as thrown Error objects with .code = 'quota' | 'offline' | 'key' | 'empty' | 'http'.
//
// A pasted YouTube link or an 11-character video id never calls the API (see parseVideoId).

const CACHE_KEY = 'bc.tv.cache.v1';
const COUNT_KEY = 'bc.tv.searches.v1';
const MAX_CACHE = 60;

/** localStorage can throw (private mode, blocked storage): every access goes through these. */
function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked: no cache */ }
}

/** A YouTube URL (watch, youtu.be, shorts, embed, live) or a bare 11-character id → id, else null. */
export function parseVideoId(text) {
  const s = String(text || '').trim();
  // A bare id: 11 characters with a digit, '-' or '_' (so an 11-letter word like "photography"
  // is still searched for) and both small and capital letters or a digit.
  if (/^[\w-]{11}$/.test(s) && /[0-9_-]/.test(s) && /[a-z]/.test(s) && /[A-Z0-9]/.test(s)) return s;
  const m = s.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? m[1] : null;
}

/** Turn HTML entities from the API (&amp; &#39; …) into plain text. */
function plain(s) {
  const el = document.createElement('textarea');
  el.innerHTML = s || '';
  return el.value;
}

function card(id, sn) {
  if (!id || !sn) return null;
  const th = sn.thumbnails || {};
  return {
    id,
    title: plain(sn.title),
    channel: plain(sn.videoOwnerChannelTitle || sn.channelTitle || ''),
    thumb: (th.medium || th.high || th.default || {}).url || `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
    published: sn.publishedAt || '',
  };
}

export class YouTubeClient {
  /** @param {object} cfg data/villa.json → tv */
  constructor(cfg) {
    this.cfg = cfg;
    this.cache = readJson(CACHE_KEY, {});
  }

  get hasKey() { return !!this.cfg.apiKey; }

  /** How many new searches this phone may still start today. */
  searchesLeft() {
    const today = new Date().toISOString().slice(0, 10);
    const c = readJson(COUNT_KEY, {});
    return c.day === today ? Math.max(0, this.cfg.searchesPerDay - (c.n || 0)) : this.cfg.searchesPerDay;
  }

  countSearch() {
    const today = new Date().toISOString().slice(0, 10);
    const c = readJson(COUNT_KEY, {});
    writeJson(COUNT_KEY, { day: today, n: (c.day === today ? c.n || 0 : 0) + 1 });
  }

  fromCache(key, hours) {
    const hit = this.cache[key];
    return hit && Date.now() - hit.t < hours * 3600e3 ? hit.v : null;
  }

  toCache(key, value) {
    this.cache[key] = { t: Date.now(), v: value };
    const keys = Object.keys(this.cache);
    if (keys.length > MAX_CACHE) {
      keys.sort((a, b) => this.cache[a].t - this.cache[b].t).slice(0, keys.length - MAX_CACHE).forEach((k) => delete this.cache[k]);
    }
    writeJson(CACHE_KEY, this.cache);
  }

  async call(path, params) {
    if (!this.hasKey) throw Object.assign(new Error('no key'), { code: 'key' });
    const q = new URLSearchParams({ ...params, key: this.cfg.apiKey });
    let res;
    try {
      res = await fetch(`${this.cfg.apiBase}/${path}?${q}`, { referrerPolicy: 'strict-origin-when-cross-origin' });
    } catch {
      throw Object.assign(new Error('offline'), { code: 'offline' });
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const reason = body?.error?.errors?.[0]?.reason || '';
      const code = /quota|rateLimit/i.test(reason) ? 'quota' : res.status === 403 || res.status === 400 ? 'key' : 'http';
      throw Object.assign(new Error(body?.error?.message || `HTTP ${res.status}`), { code, reason });
    }
    return body;
  }

  /**
   * One page of a home-screen row (data/villa.json → tv.rows[]).
   * @returns {Promise<{items:object[], next:string|null}>}
   */
  async row(row, pageToken = '') {
    const key = `row:${row.id}:${pageToken}`;
    const hit = this.fromCache(key, this.cfg.cacheHours.list);
    if (hit) return hit;
    let out;
    if (row.type === 'popular') {
      const p = { part: 'snippet,status', chart: 'mostPopular', regionCode: this.cfg.regionCode, maxResults: this.cfg.maxResults };
      if (row.categoryId) p.videoCategoryId = row.categoryId;
      if (pageToken) p.pageToken = pageToken;
      const d = await this.call('videos', p);
      out = { items: (d.items || []).filter((v) => v.status?.embeddable !== false).map((v) => card(v.id, v.snippet)).filter(Boolean), next: d.nextPageToken || null };
    } else {
      // A channel's uploads are a playlist whose id is the channel id with UC → UU.
      const playlistId = row.type === 'uploads' ? String(row.channelId || '').replace(/^UC/, 'UU') : row.playlistId;
      const p = { part: 'snippet,status', playlistId, maxResults: Math.min(50, this.cfg.maxResults) };
      if (pageToken) p.pageToken = pageToken;
      const d = await this.call('playlistItems', p);
      out = {
        items: (d.items || []).filter((v) => v.status?.privacyStatus !== 'private' && v.snippet?.title !== 'Deleted video')
          .map((v) => card(v.snippet?.resourceId?.videoId, v.snippet)).filter(Boolean),
        next: d.nextPageToken || null,
      };
    }
    this.toCache(key, out);
    return out;
  }

  /** Search all of YouTube (embeddable videos only). Cached; limited per phone per day. */
  async search(query, pageToken = '') {
    const q = String(query || '').trim().slice(0, 120);
    if (!q) throw Object.assign(new Error('empty'), { code: 'empty' });
    const key = `search:${q.toLowerCase()}:${pageToken}`;
    const hit = this.fromCache(key, this.cfg.cacheHours.search);
    if (hit) return hit;
    if (this.searchesLeft() <= 0) throw Object.assign(new Error('daily limit'), { code: 'quota' });
    const p = {
      part: 'snippet', type: 'video', videoEmbeddable: 'true', q, maxResults: this.cfg.maxResults,
      regionCode: this.cfg.regionCode, safeSearch: this.cfg.safeSearch,
    };
    if (pageToken) p.pageToken = pageToken;
    this.countSearch();
    const d = await this.call('search', p);
    const out = { items: (d.items || []).map((v) => card(v.id?.videoId, v.snippet)).filter(Boolean), next: d.nextPageToken || null };
    this.toCache(key, out);
    return out;
  }

  /** The embedded player URL for a video (YouTube's own player, no-cookie host). */
  embedUrl(id) {
    const P = this.cfg.player;
    const origin = encodeURIComponent(location.origin);
    return `${P.host}/embed/${encodeURIComponent(id)}?${P.params}&origin=${origin}`;
  }
}
