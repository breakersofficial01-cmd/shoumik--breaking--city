// Node module hook for tools/missions-check (part A2): `import 'three'` → stub-three.mjs.
export async function resolve(specifier, context, next) {
  if (specifier === 'three') return { url: new URL('./stub-three.mjs', import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
