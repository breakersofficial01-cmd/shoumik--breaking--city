// Node module hook for tools/missions-check (part A2): `import 'three'` → stub-three.mjs, and the
// shared fleet / crowd modules (they pull in real three.js add-ons) → stub-fleet.mjs.
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: new URL('./stub-three.mjs', import.meta.url).href, shortCircuit: true };
  if (/entities\/vehicles\/fleet\.js$|entities\/people\/crowd\.js$/.test(specifier)) return { url: new URL('./stub-fleet.mjs', import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
