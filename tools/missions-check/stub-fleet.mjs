// tools/missions-check (part A2): stands in for the shared fleet / crowd, which need real three.js.
// The glue test runs the feature without mission cars or people (actors = null): the M2 step
// logic itself is tested with a fake actors service in m2.mjs.
export async function acquireFleet() { throw new Error('no fleet in the Node glue test'); }
export async function acquireCrowd() { throw new Error('no crowd in the Node glue test'); }
