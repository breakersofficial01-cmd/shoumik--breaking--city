// Small YouTube Data API v3 client for the villa TV (owner-approved 2026-12-01, see CLAUDE.md).
//
// Everything is read-only, uses the owner's browser key from data/villa.json → tv.apiKey
// (restricted in Google Cloud to the game's website) and returns plain video cards:
//     { id, title, channel, thumb, published, short }
// Owner 2026-12-02: players can NOT search YouTube. They only browse the lists in tv.rows:
//   uploads        a channel's newest videos                         (1 unit)
//   shorts         a channel's Shorts (its "UUSH…" Shorts playlist)  (1 unit)
//   playlist       one playlist                                      (1 unit)
//   popular        YouTube's trending videos in tv.regionCode        (1 unit)
//   popularShorts  popular Shorts in Bangladesh, CHOSEN BY THE GAME: a fixed search
//                  (row.query, short videos, safe search strict, last row.days days, most viewed)
//                                                                   (100 units)
// Costs come from ONE shared daily quota for all players (10,000 units), so every list is cached
// on the phone (tv.cacheHours.list) and the Popular Shorts list for tv.cacheHours.popularShorts
// hours (one page only, never "more"), and it is only fetched when its tab is opened.
// Errors come back as thrown Error objects with .code = 'quota' | 'offline' | 'key' | 'http'.

const CACHE_KEY = 'bc.tv.cache.v1';
const MAX_CACHE = 60;

/** localStorage can throw (private mode, blocked storage): every access goes through these. */
function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked: no cache */ }
}

/** Turn HTML entities from the API (&amp; &#39; …) into plain text. */
function plain(s) {
  const el = document.createElement('textarea');
  el.innerHTML = s || '';
  return el.value;
}

function card(id, sn, short = false) {
  if (!id || !sn) return null;
  const th = sn.thumbnails || {};
  return {
    id,
    title: plain(sn.title),
    channel: plain(sn.videoOwnerChannelTitle || sn.channelTitle || ''),
    thumb: (th.medium || th.high || th.default || {}).url || `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
    published: sn.publishedAt || '',
    short,
  };
}

export class YouTubeClient {
  /** @param {object} cfg data/villa.json → tv */
  constructor(cfg) {
    this.cfg = cfg;
    this.cache = readJson(CACHE_KEY, {});
  }

  get hasKey() { return !!this.cfg.apiKey; }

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
    const hours = row.type === 'popularShorts' ? this.cfg.cacheHours.popularShorts : this.cfg.cacheHours.list;
    const hit = this.fromCache(key, hours);
    if (hit) return hit;
    let out;
    if (row.type === 'popularShorts') {
      // The game's own fixed search (players cannot type one): popular short videos in Bangladesh.
      const p = {
        part: 'snippet', type: 'video', videoDuration: 'short', videoEmbeddable: 'true',
        q: row.query || '#shorts', order: 'viewCount', regionCode: this.cfg.regionCode,
        safeSearch: 'strict', maxResults: 50,
        publishedAfter: new Date(Date.now() - (row.days || 7) * 86400e3).toISOString(),
      };
      if (row.language) p.relevanceLanguage = row.language;
      const d = await this.call('search', p);
      out = { items: (d.items || []).map((v) => card(v.id?.videoId, v.snippet, true)).filter(Boolean), next: null };
    } else if (row.type === 'popular') {
      const p = { part: 'snippet,status', chart: 'mostPopular', regionCode: this.cfg.regionCode, maxResults: this.cfg.maxResults };
      if (row.categoryId) p.videoCategoryId = row.categoryId;
      if (pageToken) p.pageToken = pageToken;
      const d = await this.call('videos', p);
      out = { items: (d.items || []).filter((v) => v.status?.embeddable !== false).map((v) => card(v.id, v.snippet)).filter(Boolean), next: d.nextPageToken || null };
    } else {
      // A channel's uploads are a playlist whose id is the channel id with UC → UU; its Shorts
      // are the playlist UC → UUSH (YouTube's own Shorts list of the channel).
      const ch = String(row.channelId || '');
      const playlistId = row.type === 'uploads' ? ch.replace(/^UC/, 'UU') : row.type === 'shorts' ? ch.replace(/^UC/, 'UUSH') : row.playlistId;
      const short = row.type === 'shorts';
      const p = { part: 'snippet,status', playlistId, maxResults: Math.min(50, this.cfg.maxResults) };
      if (pageToken) p.pageToken = pageToken;
      let d;
      try { d = await this.call('playlistItems', p); } catch (err) {
        if (short && err.code === 'http') d = { items: [] }; // a channel without Shorts has no Shorts playlist (404)
        else throw err;
      }
      out = {
        items: (d.items || []).filter((v) => v.status?.privacyStatus !== 'private' && v.snippet?.title !== 'Deleted video')
          .map((v) => card(v.snippet?.resourceId?.videoId, v.snippet, short)).filter(Boolean),
        next: d.nextPageToken || null,
      };
    }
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
