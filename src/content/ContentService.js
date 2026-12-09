// Content Service — the ONE door all game content comes through (CLAUDE.md rule 2).
// Game code asks:  content.get('lessons')   and never fetches content files itself.
//
// How a content type is loaded:
//   1. The local JSON (data/<type>.json) is always read first. It holds the `source` setting
//      and is the offline fallback.
//   2. If source.type names a remote adapter (e.g. "googleSheet"), that adapter is tried:
//      fresh cache -> network -> stale cache -> local JSON. Any error just moves down the list.
//   3. The result goes through the type's schema validator. Bad rows are skipped and
//      listed in the report (shown by the admin check in Session 5).
//
// To add a content type (e.g. posters): write a validator in validators.js and call
// content.registerType('posters', { localPath: 'data/posters.json', validate: validatePosters }).

import { log } from '../core/debug.js';
import { events } from '../core/events.js';
import { LocalJsonAdapter } from './adapters/LocalJsonAdapter.js';
import { GoogleSheetCsvAdapter } from './adapters/GoogleSheetCsvAdapter.js';
import { SheetApiAdapter } from './adapters/SheetApiAdapter.js';
import { validateLessons, validatePlaces, validateProducts } from './validators.js';

const CACHE_PREFIX = 'breakingCity.content.';

class ContentService {
  constructor() {
    this.adapters = new Map();
    this.types = new Map();
    this.loaded = new Map();   // type -> { items, defaults, report }
    this.registerAdapter(new LocalJsonAdapter());
    this.registerAdapter(new GoogleSheetCsvAdapter());
    this.registerAdapter(new SheetApiAdapter());
    this.sheet = null;          // data/sheet.json (Session 9), set by configureSheet()
    this.registerType('lessons', { localPath: 'data/lessons.json', validate: validateLessons });
    // Places are needed while the city is laid out (landmark plots), so they load at boot too.
    this.registerType('places', { localPath: 'data/places.json', validate: validatePlaces });
    // Session 9: product names / prices / pictures (Products tab of the Google Sheet).
    this.registerType('products', { localPath: 'data/products.json', validate: validateProducts });
  }

  /**
   * Roadmap 3: a city's own content files (data/cities.json → content, e.g. ['places']).
   * Each listed type is read from data/cities/<id>/<type>.json instead of data/<type>.json.
   * Call before loadAll().
   */
  setCity(cityId, types = []) {
    // Roadmap 3 C5: remembered, so types a feature registers later (hotspots, posters) also
    // read the city's file (see registerType).
    this.cityPaths = new Map(types.map((type) => [type, `data/cities/${cityId}/${type}.json`]));
    for (const type of types) {
      const def = this.types.get(type);
      if (def) def.localPath = this.cityPaths.get(type);
    }
  }

  /** Session 9: the shared Google Sheet settings (data/sheet.json). Call before loadAll(). */
  configureSheet(sheetCfg) {
    this.sheet = sheetCfg || null;
  }

  registerAdapter(adapter) {
    this.adapters.set(adapter.id, adapter);
  }

  /** @param {string} name  @param {{localPath:string, validate:(raw:any)=>{items:any[],defaults?:object,skipped:any[]}}} def */
  registerType(name, def) {
    const cityPath = this.cityPaths?.get(name);
    this.types.set(name, { name, ...def, ...(cityPath ? { localPath: cityPath } : {}) });
  }

  readCache(type) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + type);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  writeCache(type, sourceKey, data) {
    try {
      localStorage.setItem(CACHE_PREFIX + type, JSON.stringify({ savedAt: Date.now(), sourceKey, data }));
    } catch (err) {
      log.warn('content cache not written', err);
    }
  }

  /** Try the remote adapter. Returns { raw, source } or null to fall back to local. */
  async loadRemote(typeDef, source) {
    const adapter = this.adapters.get(source.type);
    const cfg = source[source.type] || {};
    if (!adapter) {
      log.warn(`content "${typeDef.name}": unknown source "${source.type}", using local file`);
      return null;
    }
    const sourceKey = JSON.stringify(cfg);
    const cache = this.readCache(typeDef.name);
    const cacheOk = cache && cache.sourceKey === sourceKey;
    const maxAge = (cfg.refreshMinutes ?? 60) * 60000;
    if (cacheOk && Date.now() - cache.savedAt < maxAge) {
      return { raw: cache.data, source: `${adapter.id} (cached)` };
    }
    try {
      const raw = await adapter.load(typeDef, cfg);
      this.writeCache(typeDef.name, sourceKey, raw);
      return { raw, source: adapter.id };
    } catch (err) {
      log.warn(`content "${typeDef.name}": ${adapter.id} failed (${err.message})`);
      if (cacheOk) return { raw: cache.data, source: `${adapter.id} (old cache, offline)` };
      return null;
    }
  }

  /** Load one content type. Never throws for bad content; only if the local file is missing. */
  async load(type) {
    const typeDef = this.types.get(type);
    if (!typeDef) throw new Error(`unknown content type "${type}"`);

    const local = await this.adapters.get('local').load(typeDef);
    let raw = local;
    let source = 'local';
    let wanted = local?.source?.type || 'local';
    let sourceCfg = local?.source;
    if (wanted === 'sheetApi') {
      // The sheet's web-app link lives in ONE place (data/sheet.json) for every content type.
      if (!this.sheet?.apiUrl) { wanted = 'local'; source = 'local (sheet not connected yet)'; }
      else sourceCfg = { type: 'sheetApi', sheetApi: { url: this.sheet.apiUrl, refreshMinutes: this.sheet.refreshMinutes, timeoutMs: this.sheet.timeoutMs } };
    }
    if (wanted !== 'local') {
      const remote = await this.loadRemote(typeDef, sourceCfg);
      if (remote) {
        // Remote data carries rows only; settings like `defaults` stay in the local file.
        raw = { ...local, ...remote.raw };
        source = remote.source;
      } else {
        source = 'local (fallback)';
      }
    }

    let result = typeDef.validate(raw);
    if (result.items.length === 0 && raw !== local) {
      log.warn(`content "${type}": remote data had no valid rows, using local file`);
      raw = local;
      source = 'local (fallback)';
      result = typeDef.validate(local);
    }
    const skipped = [...(result.skipped || []), ...(raw.extraSkipped || [])];
    for (const s of skipped) log.warn(`content "${type}": skipped ${s.id} — ${s.reason}`);

    const entry = {
      items: result.items,
      defaults: result.defaults || {},
      report: { type, source, loadedAt: Date.now(), count: result.items.length, skipped },
    };
    this.loaded.set(type, entry);
    log.info(`content "${type}": ${entry.report.count} loaded from ${source}, ${skipped.length} skipped`);
    events.emit('content:loaded', entry.report);
    return entry;
  }

  /** Load every registered type. A failing type is logged and left empty. */
  async loadAll() {
    for (const type of this.types.keys()) {
      try {
        await this.load(type);
      } catch (err) {
        log.error(`content "${type}" could not be loaded`, err);
        this.loaded.set(type, { items: [], defaults: {}, report: { type, source: 'none', loadedAt: Date.now(), count: 0, skipped: [{ id: '(file)', reason: err.message }] } });
      }
    }
  }

  /** Items of a loaded type (empty list if not loaded). */
  get(type) {
    return this.loaded.get(type)?.items || [];
  }

  /** Type-level settings from the local file (e.g. lessons defaults). */
  getDefaults(type) {
    return this.loaded.get(type)?.defaults || {};
  }

  /** What loaded, from where, and what was skipped (for the ?admin=1 check). */
  getReport(type) {
    return this.loaded.get(type)?.report || null;
  }
}

export const content = new ContentService();
