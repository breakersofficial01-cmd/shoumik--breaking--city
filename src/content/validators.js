// Schema validators. One per content type. A validator takes the raw file/sheet data and
// returns { items, defaults, skipped } — bad rows are SKIPPED and reported, never thrown,
// so one typo in a sheet can't crash the game (CLAUDE.md rule 2).

const INSTITUTES = ['breaking-school', 'breaking-biology'];
const LETTERS = ['A', 'B', 'C', 'D'];

const isText = (v) => typeof v === 'string' && v.trim().length > 0;

function isHttpUrl(v) {
  if (!isText(v)) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

const LESSON_DEFAULTS = {
  language: 'bn',
  rewardPerCorrect: 150,
  questionsPerAttempt: 3,
  maxAttempts: 2,
  timePerQuestionSec: 30,
  shuffleOptions: true,
};

/** Check one question. Returns a clean question or { error }. */
function cleanQuestion(q, index) {
  if (!q || typeof q !== 'object') return { error: 'question is not an object' };
  const id = isText(q.id) ? q.id.trim() : `q${index + 1}`;
  if (!isText(q.question)) return { error: `${id}: question text is empty` };
  const options = {};
  for (const letter of LETTERS) {
    const text = q.options?.[letter];
    if (!isText(text)) return { error: `${id}: option ${letter} is empty` };
    options[letter] = text.trim();
  }
  const answer = isText(q.answer) ? q.answer.trim().toUpperCase() : '';
  if (!LETTERS.includes(answer)) return { error: `${id}: answer must be A, B, C or D (got "${q.answer ?? ''}")` };
  return {
    value: {
      id,
      question: q.question.trim(),
      options,
      answer,
      explanation: isText(q.explanation) ? q.explanation.trim() : '',
      topic: isText(q.topic) ? q.topic.trim() : '',     // Session 9: Questions tab → topic
    },
  };
}

/**
 * Validate lessons (shape of data/lessons.json → lessons[]).
 * @param {{defaults?:object, lessons?:any[]}} raw
 */
export function validateLessons(raw) {
  const skipped = [];
  const items = [];
  const defaults = { ...LESSON_DEFAULTS, ...(raw?.defaults || {}) };
  const list = Array.isArray(raw?.lessons) ? raw.lessons : [];
  if (!Array.isArray(raw?.lessons)) skipped.push({ id: '(file)', reason: '"lessons" list is missing' });
  const seen = new Set();

  list.forEach((lesson, i) => {
    const label = isText(lesson?.id) ? lesson.id : `lesson #${i + 1}`;
    const skip = (reason) => skipped.push({ id: label, reason });

    if (!lesson || typeof lesson !== 'object') return skip('not an object');
    if (!isText(lesson.id)) return skip('id is empty');
    if (seen.has(lesson.id)) return skip('duplicate id');
    if (!INSTITUTES.includes(lesson.institute)) return skip(`institute must be one of ${INSTITUTES.join(', ')}`);
    if (!isText(lesson.title)) return skip('title is empty');
    if (!isHttpUrl(lesson.youtubeUrl)) return skip('youtubeUrl is not a valid link');

    const questions = [];
    const qIds = new Set();
    (Array.isArray(lesson.questions) ? lesson.questions : []).forEach((q, qi) => {
      const res = cleanQuestion(q, qi);
      if (res.error) return skipped.push({ id: `${label} / ${res.error.split(':')[0]}`, reason: res.error });
      if (qIds.has(res.value.id)) return skipped.push({ id: `${label} / ${res.value.id}`, reason: 'duplicate question id' });
      qIds.add(res.value.id);
      questions.push(res.value);
    });
    if (questions.length === 0) return skip('no valid questions');

    const reward = Number(lesson.rewardPerCorrect);
    seen.add(lesson.id);
    items.push({
      id: lesson.id.trim(),
      institute: lesson.institute,
      language: isText(lesson.language) ? lesson.language : defaults.language,
      subject: isText(lesson.subject) ? lesson.subject.trim() : '',
      chapter: isText(lesson.chapter) ? lesson.chapter.trim() : '',
      title: lesson.title.trim(),
      youtubeUrl: lesson.youtubeUrl.trim(),
      // Session 9 (Classes tab): picture + text for the class landing page. Optional.
      thumbnail: isHttpUrl(lesson.thumbnail) || /^[\w./-]+\.(jpe?g|png|webp)$/i.test(lesson.thumbnail || '') ? lesson.thumbnail.trim() : '',
      description: isText(lesson.description) ? lesson.description.trim() : '',
      rewardPerCorrect: Number.isFinite(reward) && reward >= 0 ? reward : defaults.rewardPerCorrect,
      active: lesson.active !== false,
      questions,
    });
  });

  return { items, defaults, skipped };
}

const SIDES = ['N', 'S', 'E', 'W'];

/**
 * Validate hangout spots (shape of data/hotspots.json).
 * @param {{settings?:object, hotspots?:any[]}} raw
 */
export function validateHotspots(raw) {
  const skipped = [];
  const items = [];
  const list = Array.isArray(raw?.hotspots) ? raw.hotspots : [];
  if (!Array.isArray(raw?.hotspots)) skipped.push({ id: '(file)', reason: '"hotspots" list is missing' });
  const seen = new Set();
  const num = (v, fallback, min, max) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : fallback);

  list.forEach((h, i) => {
    const label = isText(h?.id) ? h.id : `hotspot #${i + 1}`;
    const skip = (reason) => skipped.push({ id: label, reason });
    if (!h || typeof h !== 'object') return skip('not an object');
    if (!isText(h.id)) return skip('id is empty');
    if (seen.has(h.id)) return skip('duplicate id');
    // Roadmap 3 C4: rows of the grown city can be NEGATIVE (row -6 = north edge, data/world.json grid.origin).
    if (!Number.isInteger(h.col) || !Number.isInteger(h.row)) return skip('col and row must be whole numbers');
    const side = isText(h.side) ? h.side.trim().toUpperCase() : '';
    if (!SIDES.includes(side)) return skip('side must be N, S, E or W');
    seen.add(h.id);
    items.push({
      id: h.id.trim(),
      name: h.name && typeof h.name === 'object' ? h.name : { en: h.id, bn: h.id },
      col: h.col,
      row: h.row,
      side,
      along: num(h.along, 0.5, 0.05, 0.95),
      inset: num(h.inset, 0.75, 0.4, 30),
      rows: Math.round(num(h.rows, 1, 1, 3)),
      dancers: Math.round(num(h.dancers, 6, 1, 12)),
      bpm: num(h.bpm, 112, 70, 150),
      active: h.active !== false,
    });
  });
  return { items, defaults: raw?.settings || {}, skipped };
}

/**
 * Validate named places (shape of data/places.json). col/row = road junction next to it.
 * @param {{places?:any[]}} raw
 */
export function validatePlaces(raw) {
  const skipped = [];
  const items = [];
  const list = Array.isArray(raw?.places) ? raw.places : [];
  if (!Array.isArray(raw?.places)) skipped.push({ id: '(file)', reason: '"places" list is missing' });
  const seen = new Set();
  const blocks = new Set(); // one landmark per city block
  list.forEach((p, i) => {
    const label = isText(p?.id) ? p.id : `place #${i + 1}`;
    const skip = (reason) => skipped.push({ id: label, reason });
    if (!p || typeof p !== 'object') return skip('not an object');
    if (!isText(p.id)) return skip('id is empty');
    if (seen.has(p.id)) return skip('duplicate id');
    // Roadmap 3 C4: rows of the grown city can be NEGATIVE (row -6 = north edge, data/world.json grid.origin).
    if (!Number.isInteger(p.col) || !Number.isInteger(p.row)) return skip('col and row must be whole numbers');
    seen.add(p.id);
    // Optional landmark: { type, block:[col,row] | area:"<area id>", facing:"N|S|E|W", clear? }.
    let landmark = null;
    const lm = p.landmark;
    if (lm && typeof lm === 'object') {
      const blockOk = Array.isArray(lm.block) && lm.block.length === 2 && lm.block.every((n) => Number.isInteger(n));
      // Roadmap 3 C5: or a free spot `at` [col, row] (fractions allowed, may be outside the city).
      const atOk = !blockOk && Array.isArray(lm.at) && lm.at.length === 2 && lm.at.every((n) => Number.isFinite(n));
      if (isText(lm.type) && atOk) landmark = { type: lm.type.trim(), block: null, area: null, at: lm.at, half: Number.isFinite(lm.half) ? lm.half : null, facing: SIDES.includes(lm.facing) ? lm.facing : 'S', clear: null };
      else if (!isText(lm.type) || (!blockOk && !isText(lm.area))) skipped.push({ id: `${label} / landmark`, reason: 'landmark needs a type and a block [col,row], an area or a spot at [col,row]' });
      else if (blockOk && blocks.has(lm.block.join(','))) skipped.push({ id: `${label} / landmark`, reason: `block ${lm.block.join(',')} already has a landmark` });
      else {
        if (blockOk) blocks.add(lm.block.join(','));
        landmark = { type: lm.type.trim(), block: blockOk ? lm.block : null, area: blockOk ? null : lm.area.trim(), facing: SIDES.includes(lm.facing) ? lm.facing : 'S', clear: Array.isArray(lm.clear) ? lm.clear : null };
      }
    }
    items.push({ ...p, id: p.id.trim(), name: p.name && typeof p.name === 'object' ? p.name : { en: p.id, bn: p.id }, ride: p.ride !== false, landmark });
  });
  return { items, defaults: {}, skipped };
}

export const POSTER_SHAPES = ['wide', '16:9', 'tall'];

/** 'all' / '' / missing → 'all'; ['a', 'b'] or "a, b" / "a; b" → ['a', 'b'] (lowercase when `lower`). */
function idsOrAll(v, lower = false) {
  const fix = (x) => (lower ? x.trim().toLowerCase() : x.trim());
  if (Array.isArray(v)) {
    const list = v.filter(isText).map(fix);
    return list.length === 1 && list[0].toLowerCase() === 'all' ? 'all' : list;
  }
  if (!isText(v) || v.trim().toLowerCase() === 'all') return 'all';
  return v.split(/[,;]/).map(fix).filter(Boolean);
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate posters (shape of data/posters.json). Dates are YYYY-MM-DD (both days included).
 * @param {{settings?:object, posters?:any[]}} raw
 */
export function validatePosters(raw) {
  const skipped = [];
  const items = [];
  const list = Array.isArray(raw?.posters) ? raw.posters : [];
  if (!Array.isArray(raw?.posters)) skipped.push({ id: '(file)', reason: '"posters" list is missing' });
  const seen = new Set();
  list.forEach((p, i) => {
    const label = isText(p?.id) ? p.id : `poster #${i + 1}`;
    const skip = (reason) => skipped.push({ id: label, reason });
    if (!p || typeof p !== 'object') return skip('not an object');
    if (!isText(p.id)) return skip('id is empty');
    if (seen.has(p.id)) return skip('duplicate id');
    if (!isText(p.image) || p.image.trim().startsWith('/')) return skip('image must be a file like posters/my-poster.jpg (no leading /)');
    const shape = isText(p.shape) ? p.shape.trim().toLowerCase() : '';
    if (!POSTER_SHAPES.includes(shape)) return skip(`shape must be one of ${POSTER_SHAPES.join(', ')}`);
    const link = isText(p.link) ? p.link.trim() : '';
    if (link && !isHttpUrl(link)) return skip('link is not a valid http(s) address');
    for (const key of ['startDate', 'endDate']) if (isText(p[key]) && !DATE.test(p[key].trim())) return skip(`${key} must look like 2026-12-31`);
    // districts / cities: 'all' (default, any letter case, or empty) or a list of ids — a JSON list
    // or text "a, b" / "a; b" (Roadmap 3 C5 cities; C7: from the sheet's Posters tab too).
    const districts = idsOrAll(p.districts);
    const cities = idsOrAll(p.cities, true);
    if (cities !== 'all' && cities.length === 0) return skip('cities is empty: write all, or city ids like city2, city3');
    const weight = Number(p.weight);
    seen.add(p.id);
    items.push({
      id: p.id.trim(), image: p.image.trim(), shape, link,
      startDate: isText(p.startDate) ? p.startDate.trim() : '', endDate: isText(p.endDate) ? p.endDate.trim() : '',
      districts, cities, weight: Number.isFinite(weight) && weight > 0 ? weight : 1, active: p.active !== false && !/^(false|0|no|off)$/i.test(String(p.active ?? '').trim()),
    });
  });
  return { items, defaults: raw?.settings || {}, skipped };
}

/**
 * Reward codes (Session 7, data/rewards.json): unlocked after N finished lessons, shown in the
 * profile card with a Copy button. Bad rows are skipped with a reason.
 */
export function validateRewards(raw) {
  const skipped = [];
  const items = [];
  const list = Array.isArray(raw?.rewards) ? raw.rewards : [];
  if (!Array.isArray(raw?.rewards)) skipped.push({ id: '(file)', reason: '"rewards" list is missing' });
  const seen = new Set();
  const name = (v) => (isText(v) ? { en: v.trim(), bn: v.trim() } : v && (isText(v.en) || isText(v.bn)) ? { en: (v.en || v.bn).trim(), bn: (v.bn || v.en).trim() } : null);
  list.forEach((r, i) => {
    const label = isText(r?.id) ? r.id : `reward #${i + 1}`;
    const skip = (reason) => skipped.push({ id: label, reason });
    if (!r || typeof r !== 'object') return skip('not an object');
    if (!isText(r.id)) return skip('id is empty');
    if (seen.has(r.id)) return skip('duplicate id');
    const need = Number(r.lessonsRequired);
    if (!Number.isInteger(need) || need < 1) return skip('lessonsRequired must be a whole number, 1 or more');
    if (!isText(r.code)) return skip('code is empty');
    const title = name(r.title);
    if (!title) return skip('title is empty');
    const link = isText(r.link) ? r.link.trim() : '';
    if (link && !isHttpUrl(link)) return skip('link is not a valid http(s) address');
    for (const key of ['startDate', 'endDate']) if (isText(r[key]) && !DATE.test(r[key].trim())) return skip(`${key} must look like 2026-12-31`);
    seen.add(r.id);
    items.push({
      id: r.id.trim(), lessonsRequired: need, code: r.code.trim(), title, note: name(r.note) || { en: '', bn: '' }, link,
      startDate: isText(r.startDate) ? r.startDate.trim() : '', endDate: isText(r.endDate) ? r.endDate.trim() : '',
      active: r.active !== false,
    });
  });
  items.sort((a, b) => a.lessonsRequired - b.lessonsRequired);
  return { items, defaults: raw?.settings || {}, skipped };
}

// 'drink' (Roadmap 2 S4): hotel drinks; food + drink rows may also have a `heal` column.
const PRODUCT_KINDS = ['vehicles', 'weapons', 'outfits', 'food', 'drink', 'homes', 'health', 'fare', 'boats', 'helicopters', 'planes', 'city']; // fare: Roadmap 2 S6 (bus / metro / train / launch, S10: plane; Roadmap 3: cityPlane...cityToll), boats: S7, helicopters: S9, planes: S10, city: Roadmap 3 (city unlock price)

/**
 * Validate products (Session 9: the Products tab of the Google Sheet, or data/products.json).
 * A product row overrides the name / price / picture of an item the game already sells
 * (id must match data/economy.json → prices.<kind>). active=false stops selling it.
 * @param {{products?:any[]}} raw
 */
export function validateProducts(raw) {
  const skipped = [];
  const items = [];
  const seen = new Set();
  (Array.isArray(raw?.products) ? raw.products : []).forEach((r, i) => {
    const id = isText(r?.id) ? r.id.trim() : '';
    const label = id || `product #${i + 1}`;
    if (!id) return skipped.push({ id: label, reason: 'product_id is empty' });
    if (!PRODUCT_KINDS.includes(r.kind)) return skipped.push({ id: label, reason: `kind must be one of ${PRODUCT_KINDS.join(', ')}` });
    const key = `${r.kind}/${id}`;
    if (seen.has(key)) return skipped.push({ id: label, reason: 'duplicate product' });
    const price = r.price === '' || r.price == null ? null : Number(r.price);
    if (price !== null && !(Number.isFinite(price) && price >= 0)) return skipped.push({ id: label, reason: `price "${r.price}" is not a number` });
    const heal = r.heal === '' || r.heal == null ? null : Number(r.heal);
    if (heal !== null && !(Number.isFinite(heal) && heal >= 0)) return skipped.push({ id: label, reason: `heal "${r.heal}" is not a number` });
    seen.add(key);
    items.push({
      id, kind: r.kind, price, heal,
      name: { en: isText(r.name_en) ? r.name_en.trim() : '', bn: isText(r.name_bn) ? r.name_bn.trim() : '' },
      image: isHttpUrl(r.image_url) ? r.image_url.trim() : '',
      model: isText(r.model_url) ? r.model_url.trim() : '',
      description: isText(r.description) ? r.description.trim() : '',
      active: r.active !== false && !/^(false|0|no|off)$/i.test(String(r.active ?? '')),
    });
  });
  return { items, defaults: {}, skipped };
}
