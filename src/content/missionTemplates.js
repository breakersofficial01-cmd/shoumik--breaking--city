// Mission templates (Roadmap 4 M2): ready-made step lists with BLANKS, kept in
// data/missions.json → templates. A storyboard mission (side job) names a template and fills
// its blanks, so a new side job is one data row:
//
//   templates.delivery = { "blanks": ["from", "to", "item", "itemName"],
//                          "defaults": { "time": 150 }, "area": true,
//                          "steps": [ { "type": "pickup", "place": "{from}", "item": "{item}", … }, … ] }
//   mission row        = { "id": "…", "template": "delivery",
//                          "fill": { "from": "nilkhet", "to": "farmgate", "item": "books", … }, … }
//
// How a blank is filled: a string that is EXACTLY "{name}" becomes the fill value (any JSON: a
// place id, a number, a { bn, en } text, a list of checkpoints); "{name}" inside a longer string
// is replaced by the value's text. A blank the row does not fill uses the template's `defaults`;
// a REQUIRED blank (listed in `blanks`, no default) that is missing = the row is skipped.
// Pure JavaScript (no DOM): the validator and tools/missions-check.js use it.

const BLANK = /^\{(\w+)\}$/;
const BLANK_IN = /\{(\w+)\}/g;
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** Replace blanks everywhere inside `value` (objects, lists, strings). */
function fillValue(value, fill) {
  if (typeof value === 'string') {
    const whole = BLANK.exec(value);
    if (whole && whole[1] in fill) return clone(fill[whole[1]]);
    return value.replace(BLANK_IN, (m, k) => (k in fill && typeof fill[k] !== 'object' ? String(fill[k]) : m));
  }
  if (Array.isArray(value)) return value.map((v) => fillValue(v, fill));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = fillValue(v, fill);
    return out;
  }
  return value;
}

/** Blank names still left anywhere inside `value` (a missing fill). */
function leftBlanks(value, found = new Set()) {
  if (typeof value === 'string') for (const m of value.matchAll(BLANK_IN)) found.add(m[1]);
  else if (Array.isArray(value)) value.forEach((v) => leftBlanks(v, found));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => leftBlanks(v, found));
  return found;
}

/**
 * A mission row that names a template → the same row with `steps` (and `area`) filled in.
 * Rows with their own `steps` (or no template) are returned as they are: `template` is then
 * just a label.
 * @returns {{ row?: object, error?: string }}
 */
export function expandTemplate(row, templates) {
  if (!row || typeof row !== 'object' || row.steps || typeof row.template !== 'string') return { row };
  const T = templates?.[row.template];
  if (!T) return { error: `unknown template "${row.template}"` };
  if (!Array.isArray(T.steps) || T.steps.length === 0) return { error: `template "${row.template}" has no steps` };
  const fill = { ...(T.defaults || {}), ...(row.fill && typeof row.fill === 'object' ? row.fill : {}) };
  const missing = (T.blanks || []).filter((b) => !(b in fill));
  if (missing.length) return { error: `template "${row.template}" needs ${missing.map((b) => `"${b}"`).join(', ')} in fill` };
  const steps = fillValue(T.steps, fill);
  const left = [...leftBlanks(steps)];
  if (left.length) return { error: `template "${row.template}": blank ${left.map((b) => `{${b}}`).join(', ')} is not filled` };
  const out = { ...row, steps };
  if (out.area === undefined && T.area !== undefined) out.area = T.area;
  return { row: out };
}
