// Sections of tools/c7-check.js (Roadmap 3 C7). Each one gets ctx = { page, check, shot, boot, ... }.

// ------------------------------------------------------------------ travel-scene variety
export async function travel({ page, check, shot, boot, ROOT, fs, path }) {
  console.log('--- travel scenes');
  const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/travel.json'), 'utf8'));
  const variants = T.scene.variants || [];
  const types = new Set(variants.flatMap((v) => v.biomes.map((b) => b.type)));
  check(variants.length >= 5, `${variants.length} trip variants in data/travel.json (${variants.map((v) => v.id).join(', ')})`);
  for (const ty of ['fields', 'desert', 'sea', 'mountains', 'river', 'city']) check(types.has(ty), `a variant passes ${ty}`);
  check(variants.some((v) => v.night) && new Set(variants.map((v) => v.time)).size >= 4, `different times of day (${[...new Set(variants.map((v) => v.time))].join(', ')})`);
  await boot();
  // Picking: never the same twice in a row, and every variant comes up for every mode.
  const picks = await page.evaluate(async () => {
    const { pickVariant } = await import('./src/ui/travelScene/variants.js');
    const S = window.BC.config.get('travel').scene;
    const out = {};
    for (const mode of ['plane', 'heli', 'train', 'ship', 'car']) out[mode] = Array.from({ length: 60 }, () => pickVariant(S, mode).id);
    return out;
  });
  for (const [mode, list] of Object.entries(picks)) {
    const repeats = list.filter((id, i) => i && id === list[i - 1]).length;
    check(repeats === 0 && new Set(list).size >= Math.min(variants.length, 5), `${mode}: 60 trips, ${new Set(list).size} different scenes, ${repeats} repeats in a row`);
  }
  // Photos: every variant once, cycling through the modes; and a frame-time sample.
  const modes = ['train', 'plane', 'car', 'ship', 'heli', 'train'];
  for (let i = 0; i < variants.length; i++) {
    const v = variants[i], mode = modes[i % modes.length];
    const r = await page.evaluate(async ({ id, mode }) => {
      const { TravelScene } = await import('./src/ui/travelScene/index.js');
      const B = window.BC;
      B.setPaused('c7', true);
      const trip = new TravelScene({ cfg: B.config.get('travel'), mode, toName: 'Shoumik City', variant: id });
      window.__trip = trip;
      trip.progress(0.4);
      if (mode === 'car') trip.ready();
      await new Promise((r) => setTimeout(r, mode === 'car' ? 6500 : 3500));
      const info = trip.renderer.info.render;
      return { variant: trip.variant, calls: info.calls, tris: info.triangles };
    }, { id: v.id, mode });
    check(r.variant === v.id && r.calls < 120, `${v.id} (${mode}): shown, ${r.calls} draw calls, ${Math.round(r.tris / 1000)}k triangles`);
    await shot(`trip-${v.id}-${mode}`);
    await page.evaluate(() => { window.__trip.dispose(0); window.BC.setPaused('c7', false); });
    await page.waitForTimeout(300);
  }
}

// ------------------------------------------------------------------ a map per city
export async function maps({ page, check, shot, boot, ROOT, CITIES, fs, path }) {
  console.log('--- maps per city');
  const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
  // Every place name of every city, to catch a pin of one city on another city's map.
  const placeFile = (id) => (id === 'breaking' ? 'data/places.json' : `data/cities/${id}/places.json`);
  const names = {};
  const terrainFile = (id) => (id === 'breaking' ? 'data/terrain.json' : `data/cities/${id}/terrain.json`);
  for (const id of CITIES) {
    const T = read(terrainFile(id));
    const land = [...(T.zones || []).map((z) => z.name), T.bridge?.name, T.sea?.name, T.mountains?.name];
    names[id] = new Set([...(read(placeFile(id)).places || []).map((p) => p.name), ...land].map((n) => n?.en).filter(Boolean));
  }
  const cityNames = Object.fromEntries(read('data/cities.json').cities.map((c) => [c.id, c.name]));
  for (const id of CITIES) {
    await boot(`&city=${id}&hour=12`);
    await page.waitForTimeout(5000);
    const r = await page.evaluate(() => {
      const B = window.BC, mm = B.features.get('minimap');
      const f = B.world.terrain?.field, L = B.world.layout;
      const box = f ? f.bounds : { x0: L.minX, z0: L.minZ, x1: L.maxX, z1: L.maxZ };
      const pins = [];
      for (const [group, pts] of mm.blips) for (const b of pts) pins.push({ group, id: b.id, x: b.x, z: b.z, en: b.label?.en || '', bn: b.label?.bn || '' });
      return { city: B.cityId, box, pins };
    });
    const others = new Set(CITIES.filter((c) => c !== id).flatMap((c) => [...names[c]]).filter((n) => !names[id].has(n)));
    const foreign = r.pins.filter((p) => p.en && others.has(p.en));
    const M = 200;
    const outside = r.pins.filter((p) => !(p.x > r.box.x0 - M && p.x < r.box.x1 + M && p.z > r.box.z0 - M && p.z < r.box.z1 + M));
    const groups = [...new Set(r.pins.map((p) => p.group))];
    console.log(`     outskirts: ${r.pins.filter((p) => p.group === 'countryside' || p.group === 'cantonment').map((p) => `${p.id}@${Math.round(p.x)},${Math.round(p.z)}`).join(' ')} · box ${Math.round(r.box.x0)},${Math.round(r.box.z0)} → ${Math.round(r.box.x1)},${Math.round(r.box.z1)}`);
    check(r.city === id && r.pins.length > 20, `${id}: ${r.pins.length} pins in ${groups.length} groups`);
    check(foreign.length === 0, `${id}: no pin named after another city's place${foreign.length ? ` (${foreign.slice(0, 5).map((p) => `${p.group}:${p.en}`).join(', ')})` : ''}`);
    check(outside.length === 0, `${id}: every pin is on this city's land${outside.length ? ` (${outside.slice(0, 5).map((p) => `${p.group}:${p.id || p.en}@${Math.round(p.x)},${Math.round(p.z)}`).join(', ')})` : ''}`);
    // The big map names this city.
    await page.evaluate(() => { const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; window.BC.events.emit('map:open'); });
    await page.waitForTimeout(1200);
    const title = await page.$eval('#big-map h2', (e) => e.textContent).catch(() => '');
    check(title.includes(cityNames[id].bn), `${id}: the big map is titled "${title.trim()}"`);
    await shot(`map-${id}-big`);
    await page.evaluate(() => window.BC.features.get('minimap').bigMap.close());
    await page.waitForTimeout(400);
    const mini = await page.$('#minimap');
    if (mini) await mini.screenshot({ path: path.join(ctxOut(page), `map-${id}-mini.png`) });
  }
}
const ctxOut = (page) => page.__outDir;
// ------------------------------------------------------------------ poster cities from the sheet
export async function posters({ page, check, boot, root }) {
  console.log('--- posters: cities column from a CSV (tools/sheets/posters-sample.csv)');
  await boot();
  const r = await page.evaluate(async (url) => {
    const { GoogleSheetCsvAdapter } = await import('./src/content/adapters/GoogleSheetCsvAdapter.js');
    const { mapPosterRows } = await import('./src/content/posterRows.js');
    const { validatePosters } = await import('./src/content/validators.js');
    const { inCity, isLive } = await import('./src/features/posters/schedule.js');
    const raw = await new GoogleSheetCsvAdapter().load({ name: 'posters' }, { postersCsvUrl: url });
    const v = validatePosters({ settings: {}, ...raw });
    const today = '2026-12-09';
    const where = {};
    for (const c of ['breaking', 'city2', 'city3']) where[c] = v.items.filter((p) => p.active && isLive(p, today) && inCity(p, c)).map((p) => p.id);
    // The Apps Script answer (SheetApiAdapter) uses the same rows.
    const api = mapPosterRows([{ ID: 'x', Image: 'posters/a.jpg', Shape: 'Wide', Cities: 'city2,city3', Active: 'TRUE' }]);
    return { items: v.items.map((p) => ({ id: p.id, cities: p.cities })), skipped: v.skipped.map((s) => `${s.id}: ${s.reason}`), where, api: api[0] };
  }, `${root}tools/sheets/posters-sample.csv`);
  const by = Object.fromEntries(r.items.map((p) => [p.id, p.cities]));
  check(by['school-everywhere'] === 'all', `"all" → every city (${JSON.stringify(by['school-everywhere'])})`);
  check(JSON.stringify(by['biology-city2']) === '["city2"]', `one city (${JSON.stringify(by['biology-city2'])})`);
  check(JSON.stringify(by['led-city2-city3']) === '["city2","city3"]', `a list with commas (${JSON.stringify(by['led-city2-city3'])})`);
  check(JSON.stringify(by['school-city3-breaking']) === '["city3","breaking"]', `capitals and ; are fine (${JSON.stringify(by['school-city3-breaking'])})`);
  check(r.skipped.some((s) => s.startsWith('bad-cities')) && r.skipped.some((s) => s.startsWith('bad-shape')) && !by['bad-cities'], `bad rows skipped (${r.skipped.join(' | ')})`);
  check(r.where.breaking.join() === 'school-everywhere,school-city3-breaking', `Breaking City shows ${r.where.breaking.join(', ')}`);
  check(r.where.city2.join() === 'school-everywhere,biology-city2,led-city2-city3', `Shoumik City shows ${r.where.city2.join(', ')}`);
  check(r.where.city3.join() === 'school-everywhere,led-city2-city3,school-city3-breaking', `White Mountain City shows ${r.where.city3.join(', ')}`);
  check(r.api.shape === 'wide' && JSON.stringify(r.api.cities) === '["city2","city3"]' && r.api.active === true, `the Apps Script rows map the same way (${JSON.stringify(r.api.cities)})`);
}
// ------------------------------------------------------------------ the "new city unlocked" moment
export async function unlock({ page, check, shot, boot, base }) {
  console.log('--- new city unlocked');
  await boot();
  await page.evaluate(() => { const B = window.BC; B.economy.addCash(100000 - B.economy.getCash()); B.travel.open('plane'); });
  await page.waitForTimeout(500);
  await page.click('#travel-menu .travel-row:nth-child(1) .travel-btn'); // unlock Shoumik City
  await page.waitForTimeout(2600);
  const a = await page.evaluate(() => {
    const el = document.getElementById('city-unlock');
    return el && { city: el.dataset.city, title: el.querySelector('.cu-title').textContent, name: el.querySelector('.cu-name').textContent,
      paid: el.querySelector('.cu-paid').textContent, font: getComputedStyle(el).fontFamily, seen: window.BC.save.data.flags.cityCelebrated };
  });
  check(!!a && a.city === 'city2', `unlocking Shoumik City starts the moment (${a?.city})`);
  check(/নতুন শহর আনলক/.test(a?.title || '') && a?.name === 'সৌমিক সিটি', `in Bangla: "${a?.title}" — ${a?.name}`);
  check(/৳১৫,০০০/.test(a?.paid || ''), `Bangla digits for the price ("${a?.paid}")`);
  check(/Noirrit|Bengali|Bangla|Hind|Ador/i.test(a?.font || ''), `Bangla font (${(a?.font || '').slice(0, 60)})`);
  check(JSON.stringify(a?.seen) === '["city2"]', `remembered in the save (${JSON.stringify(a?.seen)})`);
  await shot('unlock-city2-over-menu');
  // It never blocks play: the menu underneath still works, and the game runs once the menu closes.
  await page.click('#travel-menu .travel-close');
  await page.waitForTimeout(400);
  const run = await page.evaluate(async () => {
    const B = window.BC, x0 = B.player.position.x;
    const open = !!document.getElementById('city-unlock');
    return { open, paused: B.paused, menu: !document.getElementById('travel-menu')?.hidden };
  });
  check(run.open && !run.paused && !run.menu, `the game is not paused while it shows (open ${run.open}, paused ${run.paused}, menu ${run.menu})`);
  await page.click('#city-unlock .cu-skip');
  await page.waitForTimeout(700);
  check(!(await page.$('#city-unlock')), 'the Skip button closes it');
  const again = await page.evaluate(() => window.BC.features.get('cityUnlock').show('city2'));
  check(again === false, 'not shown twice for the same city');
  await page.reload();
  await page.waitForFunction(() => window.BC && window.BC.running, null, { timeout: 180000 });
  const after = await page.evaluate(() => ({ again: window.BC.features.get('cityUnlock').show('city2'), seen: window.BC.save.data.flags?.cityCelebrated }));
  check(after.again === false && after.seen?.includes('city2'), `still not shown after a reload (${JSON.stringify(after.seen)})`);
  // It closes by itself.
  await page.evaluate(() => window.BC.features.get('cityUnlock').show('city3', { force: true }));
  const closed = await page.waitForFunction(() => !document.getElementById('city-unlock'), null, { timeout: 15000 }).then(() => true, () => false);
  check(closed, 'it closes by itself after a few seconds');
  // Photos: the owner's replay link (?celebrate=) in landscape, and portrait like a Short.
  await page.goto(`${base}&celebrate=city3`);
  await page.waitForSelector('#city-unlock', { timeout: 180000 });
  await page.waitForTimeout(3000);
  await shot('unlock-city3-landscape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}&celebrate=city2`);
  await page.waitForSelector('#city-unlock', { timeout: 180000 });
  await page.waitForTimeout(3000);
  await shot('unlock-city2-portrait');
  await page.setViewportSize({ width: 915, height: 412 });
}
// ------------------------------------------------------------------ City 3: a clearer morning hour
export async function fog({ page, check, shot, boot }) {
  console.log('--- City 3 morning clear spell');
  const sample = (h) => page.evaluate(async (h) => {
    const B = window.BC;
    B.events.emit('time:set', { hour: h });
    await new Promise((r) => setTimeout(r, 12000)); // the rain fades over fadeSeconds (10 s)
    return { hour: B.clock.hour, rain: B.weather.rain, clear: B.weather.clear, boost: B.weather.fogBoost, far: B.scene.fog.far };
  }, h);
  await boot('&city=city3&rain=1&hour=12');
  const noon = await sample(12);
  const morning = await sample(7.5);
  check(noon.clear === 0 && noon.rain > 0.5, `City 3 at noon: drizzle (rain ${noon.rain.toFixed(2)}, fog ends at ${Math.round(noon.far)} m)`);
  check(morning.clear > 0.9 && morning.rain < noon.rain && morning.far > noon.far * 1.3, `City 3 at 7:30: dry and clearer (rain ${morning.rain.toFixed(2)}, clear ${morning.clear.toFixed(2)}, fog ends at ${Math.round(morning.far)} m)`);
  const tower = await page.evaluate(() => { const s = window.BC.world.landmarks.sites.find((x) => x.id === 'clock-tower'); return s && [s.cx, s.cz]; });
  if (tower) {
    const photo = async (name) => {
      await page.evaluate(async ([x, z]) => {
        const B = window.BC;
        B.events.emit('player:teleport', { x: x + 60, z: z + 190 });
        await new Promise((r) => setTimeout(r, 1500));
        B.setPaused('shots', true);
        B.camera.position.set(x + 70, 30, z + 200);
        B.camera.lookAt(x + 20, 40, z);
        B.graphics.render(0);
      }, tower);
      await page.evaluate(() => { document.getElementById('ui').style.display = 'none'; const d = document.getElementById('debug-panel'); if (d) d.style.display = 'none'; });
      await shot(name);
      await page.evaluate(() => { document.getElementById('ui').style.display = ''; window.BC.setPaused('shots', false); });
    };
    await photo('fog-city3-0730-clear');
    await sample(12);
    await photo('fog-city3-1200-drizzle');
  }
  await boot('&hour=12');
  const bc = await sample(7.5);
  check(bc.clear === 0 && Math.abs(bc.boost - 1) < 1e-6, `Breaking City has no clear spell (clear ${bc.clear})`);
}
// ------------------------------------------------------------------ phone performance table
export async function perf({ page, check, boot, CITIES, outDir, fs, path, ROOT }) {
  console.log('--- performance per city (software GPU here: draw calls + triangles count, the ms are only relative)');
  const spots = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/performance.json'), 'utf8')).spots;
  const rows = [];
  const measure = () => page.evaluate(async () => {
    const B = window.BC;
    await new Promise((r) => setTimeout(r, 6000)); // let the blocks around build and stream in
    let calls = 0, tris = 0, frames = 0;
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      calls = Math.max(calls, B.renderer.info.render.calls);
      tris = Math.max(tris, B.renderer.info.render.triangles);
      frames++;
    }
    return { calls, tris, ms: (performance.now() - t0) / frames, geo: B.renderer.info.memory.geometries, tex: B.renderer.info.memory.textures };
  });
  for (const quality of (process.env.C7_QUALITIES || 'low,medium,high').split(',')) {
    for (const city of CITIES) {
      await boot(`&city=${city}&quality=${quality}&hour=19`);
      rows.push({ city, quality, spot: 'start', ...(await measure()) });
      for (const id of spots[city] || []) {
        const ok = await page.evaluate(async (id) => {
          const B = window.BC, L = B.world.layout;
          const p = B.content.get('places').find((x) => x.id === id);
          if (!p) return false;
          const s = B.world.landmarks?.sites.find((x) => x.id === id);
          const c = s ? { x: s.cx, z: s.cz + 30 } : L.crossingCentre(p.col, p.row);
          B.events.emit('player:teleport', { x: c.x, z: c.z });
          return true;
        }, id);
        if (!ok) { check(false, `${city}: perf spot "${id}" is not a place`); continue; }
        rows.push({ city, quality, spot: id, ...(await measure()) });
      }
    }
  }
  const lines = ['| quality | city | spot | draw calls | triangles | ms / frame (sandbox) | geometries | textures |', '|---|---|---|---:|---:|---:|---:|---:|'];
  for (const r of rows) lines.push(`| ${r.quality} | ${r.city} | ${r.spot} | ${r.calls} | ${Math.round(r.tris / 1000)}k | ${r.ms.toFixed(0)} | ${r.geo} | ${r.tex} |`);
  fs.writeFileSync(path.join(outDir, 'perf.md'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  for (const quality of [...new Set(rows.map((r) => r.quality))]) {
    const max = (c) => Math.max(...rows.filter((r) => r.city === c && r.quality === quality).map((r) => r.calls));
    const bc = max('breaking');
    check(max('city2') < bc && max('city3') < bc, `${quality}: City 2 (${max('city2')}) and City 3 (${max('city3')}) draw fewer calls than Breaking City (${bc}) at their busiest`);
    const all = Math.max(...rows.filter((r) => r.quality === quality).map((r) => r.calls));
    if (quality === 'low') check(all < 400, `low: at most ${all} draw calls anywhere (target < 400 for a mid-range phone)`);
  }
}
