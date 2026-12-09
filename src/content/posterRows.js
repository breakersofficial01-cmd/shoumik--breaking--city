// Roadmap 3 C7: rows of a "Posters" tab of the Google Sheet → the data/posters.json shape.
// Used by both sheet adapters (GoogleSheetCsvAdapter: a published CSV link; SheetApiAdapter: the
// game's Apps Script web app). The validator (validators.js → validatePosters) then checks every
// row like a row of the local file, so a bad row is skipped and logged, never a crash.
//
// Column names (first row of the tab, any letter case, spaces become _):
//   id, image, shape, link, start_date (or startDate), end_date (or endDate), districts,
//   cities, weight, active
// `districts` and `cities`: "all" (or empty) = everywhere, else a list of ids separated by commas
// (e.g. "city2, city3"). City ids are in data/cities.json (breaking, city2, city3).

const str = (v) => (v == null ? '' : String(v).trim());
const truthy = (v) => v === true || (v !== false && !/^(false|0|no|n|off)$/i.test(str(v)));

/** "all" / "" → 'all'; "city2, city3" or "city2;city3" → ['city2', 'city3']. */
export function idList(v) {
  if (Array.isArray(v)) return v.map(str).filter(Boolean);
  const s = str(v);
  if (!s || s.toLowerCase() === 'all') return 'all';
  return s.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
}

/** @param {object[]} rows  one object per sheet row (keys = column names) */
export function mapPosterRows(rows) {
  const posters = [];
  for (const r of rows || []) {
    const row = {};
    for (const [k, v] of Object.entries(r || {})) row[k.trim().toLowerCase().replace(/\s+/g, '_')] = v;
    if (!str(row.id) && !str(row.image)) continue; // empty row
    posters.push({
      id: str(row.id),
      image: str(row.image),
      shape: str(row.shape).toLowerCase(),
      link: str(row.link),
      startDate: str(row.start_date ?? row.startdate),
      endDate: str(row.end_date ?? row.enddate),
      districts: idList(row.districts),
      cities: idList(row.cities),
      weight: str(row.weight) === '' ? 1 : Number(row.weight),
      active: str(row.active) === '' ? true : truthy(row.active),
    });
  }
  return posters;
}
