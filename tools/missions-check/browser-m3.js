// tools/missions-check part B3 (Roadmap 4 M3): the demo cutscene in the real game (headless
// browser, called by tools/missions-check.js after part B2; the page runs with ?debug=1 so the
// test-only story.demo.cutscene exists). Checks letterbox bars, Bangla subtitles, hidden HUD and
// blocked controls, Shoumik on the rickshaw, a pause and a resize in the middle of the scene,
// Skip with Space and with the button, the camera / HUD / controls coming back, the scene played
// to its end, the dialogue step during play, and a reload in the middle of a scene.
// Screenshots: missions-cutscene-*.png.

/** @param {object} h  helpers from missions-check.js (page, check, shot, wait, ev, M, until, shown, textOf, giverAt, teleport, boot) */
module.exports = async function browserM3(h) {
  const { page, check, shot, wait, ev, M, until, shown, textOf, giverAt, teleport, boot } = h;
  const BN = /[ঀ-৿]/;
  const ID = 'story.demo.cutscene';
  const state = () => page.evaluate(() => {
    const B = window.BC;
    const m = B.features.get('missions');
    const hud = [...document.querySelectorAll('#ui > *')].filter((e) => !e.classList.contains('cutscene-layer') && !e.classList.contains('overlay') && !e.hidden);
    return {
      active: m.director.active,
      body: document.body.classList.contains('cutscene-on'),
      bars: document.querySelector('.cutscene-layer').classList.contains('cutscene-bars-on'),
      hudVisible: hud.filter((e) => getComputedStyle(e).visibility !== 'hidden').length,
      blocked: B.input.blocked,
      camDirector: !!B.cameraRig.director,
      sub: document.querySelector('.cutscene-sub').hidden ? '' : document.querySelector('.cutscene-sub').textContent,
      skipShown: !document.querySelector('.cutscene-skip').hidden,
      step: m.runner.step?.type || null,
      running: m.runner.running,
      shot: m.director.scene?.clock?.index ?? -1,
      t: m.director.scene?.clock?.t ?? 0,
      mode: B.player.mode,
      vehicle: B.player.vehicle?.type || null,
      frozen: B.player.frozen,
      cast: [...m.director.cast.keys()],
      x: B.player.position.x, z: B.player.position.z,
      cam: { x: B.camera.position.x, y: B.camera.position.y, z: B.camera.position.z },
    };
  });
  const quit = async () => {
    if (await M((m) => m.runner.running)) await page.click('.mission-quit', { timeout: 5000 });
    await page.waitForSelector('#mission-result:not([hidden])', { timeout: 8000 }).catch(() => {});
    if (await shown('#mission-result')) await page.click('#mission-result [data-act="close"]');
    await wait(300);
  };
  const events = () => page.evaluate(() => window.__cut || []);

  await page.evaluate(() => { window.__cut = []; window.BC.events.on('cutscene:started', (e) => window.__cut.push(['start', e.id])); window.BC.events.on('cutscene:ended', (e) => window.__cut.push(['end', e.skipped])); });
  check(await M((m, id) => m.missions.some((x) => x.id === id), ID), 'demo story mission is there with ?debug=1');
  const g = await giverAt(ID);
  await teleport(g, 1);
  check(await M((m, id) => m.start(id), ID), 'demo cutscene mission started');
  await wait(900);
  let s = await state();
  check(s.active && s.body && s.bars && s.camDirector, 'scene on: letterbox bars, cutscene camera');
  check(s.hudVisible === 0, `HUD, joystick, buttons and objective line hidden (${s.hudVisible} visible)`);
  check(s.blocked && s.skipShown && BN.test(await textOf('.cutscene-skip')), `controls blocked, Skip button in Bangla: ${await textOf('.cutscene-skip')}`);
  check(s.mode === 'vehicle' && s.vehicle === 'rickshaw', `Shoumik sits on the rickshaw (${s.mode}, ${s.vehicle})`);
  check(BN.test(s.sub), `narration subtitle in Bangla: ${s.sub}`);
  const fontOk = await page.evaluate(() => { const f = getComputedStyle(document.querySelector('.cutscene-line')).fontFamily; const v = getComputedStyle(document.documentElement).getPropertyValue('--font-bn'); return { f, v }; });
  const norm = (x) => x.replace(/["'\s]/g, '');
  check(fontOk.v && norm(fontOk.f).includes(norm(fontOk.v.split(',')[0])), `subtitles use the Bangla font from the font loader (${fontOk.f.slice(0, 50)})`);
  await shot('cutscene-letterbox');
  // keys do nothing while the scene plays
  const p0 = { x: s.x, z: s.z };
  await page.keyboard.down('KeyW'); await wait(400); await page.keyboard.up('KeyW');
  check(await page.evaluate(() => window.BC.input.move.y === 0), 'W key does nothing during the scene');

  // pause (tab hidden) in the middle: the scene waits, then goes on
  const t0 = (await state()).t;
  await page.evaluate(() => window.BC.setPaused('hidden', true));
  await wait(1200);
  const t1 = (await state()).t;
  await page.evaluate(() => window.BC.setPaused('hidden', false));
  check(Math.abs(t1 - t0) < 0.2, `paused game = paused scene (clock ${t0.toFixed(2)} → ${t1.toFixed(2)})`);
  check(await until((m) => m.director.scene?.clock?.index === 1, null, 8000), 'scene goes on after the pause → shot 2 (follow the rickshaw)');
  await wait(700);
  s = await state();
  check(/শৌমিক/.test(s.sub), `speaker + line: ${s.sub}`);
  await shot('cutscene-subtitles');
  // phone rotation / resize in the middle
  await page.setViewportSize({ width: 740, height: 360 });
  await wait(500);
  check((await state()).active, 'resize in the middle: scene still running');
  await page.setViewportSize({ width: 915, height: 412 });
  check(await until((m) => m.director.scene?.clock?.index === 2, null, 9000), 'shot 3 (hard cut / blend to the fuchka seller)');
  await wait(1200);
  await shot('cutscene-vendor');
  check((await state()).cast.includes('vendor'), 'vendor actor spawned from the crowd');

  // Space = skip
  await page.keyboard.press('Space');
  await wait(300);
  s = await state();
  check(!s.active && !s.body && !s.bars && !s.blocked && !s.skipShown, 'Space skipped: bars, HUD and controls back');
  check(await until(() => !window.BC.cameraRig.director, null, 3000), 'camera eased back to the chase camera');
  check(await until((m) => m.runner.step?.type === 'goto', null, 4000), 'mission moved on: dialogue ("wait": false) → goto');
  await wait(900);
  s = await state();
  check(s.mode === 'onFoot' && !s.frozen, `Shoumik on foot at his end mark, can move (${s.mode})`);
  check(BN.test(s.sub) && !s.bars, `dialogue subtitles during play (no bars): ${s.sub}`);
  check(await shown('.mission-bar') && BN.test(await textOf('.mission-obj')), `objective line back: ${await textOf('.mission-obj')}`);
  check(!(await shown('.mission-timer')), 'no stale ⏱ timer (the demo has no time limit)');
  const overlap = await page.evaluate(() => { const a = document.querySelector('.cutscene-sub').getBoundingClientRect(); const b = document.querySelector('.mission-bar').getBoundingClientRect(); return a.bottom > b.top && a.top < b.bottom; });
  check(!overlap, 'dialogue subtitles sit above the objective line');
  check(await page.evaluate(() => window.BC.fleet.vehicles.filter((v) => v.tags.mission && !v.removed && v.type === 'rickshaw').length === 0), 'the cutscene rickshaw is gone');
  const ev0 = await events();
  check(JSON.stringify(ev0) === JSON.stringify([['start', 'cutscene'], ['end', true]]), `events: ${JSON.stringify(ev0)}`);
  await shot('cutscene-after-skip');
  const tappable = await page.evaluate(() => {
    const ids = ['.mission-quit', '#ui .touch-btn, #ui button'];
    return ids.map((sel) => { const e = document.querySelector(sel); if (!e) return true; const r = e.getBoundingClientRect(); if (!r.width) return true; const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!hit && (hit === e || e.contains(hit)); });
  });
  check(tappable.every(Boolean), `HUD buttons can be tapped again (the cutscene layer lets taps through) ${JSON.stringify(tappable)}`);
  const before = await page.evaluate(() => ({ x: window.BC.player.position.x, z: window.BC.player.position.z }));
  await page.keyboard.down('KeyW'); await wait(700); await page.keyboard.up('KeyW');
  const after = await page.evaluate(() => ({ x: window.BC.player.position.x, z: window.BC.player.position.z }));
  check(Math.hypot(after.x - before.x, after.z - before.z) > 0.5, 'controls work again (W walks)');
  await quit();

  // play it again to the very end; the Skip BUTTON on the second run is not pressed
  await page.evaluate(() => { window.__cut = []; window.BC.save.data.missions.lastAt = {}; });
  await teleport(g, 1);
  check(await M((m, id) => m.start(id), ID), 'demo started again');
  check(await until((m) => m.runner.step?.type === 'goto', null, 30000), 'scene played to its end → goto');
  check(JSON.stringify(await events()) === JSON.stringify([['start', 'cutscene'], ['end', false]]), 'ended by itself (not skipped)');
  check(await until(() => !window.BC.cameraRig.director && !window.BC.input.blocked, null, 3000), 'camera + controls back after the full scene');
  await quit();

  // the Skip button (phones)
  await teleport(g, 1);
  await M((m, id) => m.start(id), ID);
  await wait(800);
  await page.click('.cutscene-skip');
  check(await until((m) => !m.director.active && m.runner.step?.type === 'goto', null, 4000), 'the ⏭ button skips too');
  await quit();

  // reload in the middle of a scene → the mission goes on after it, no stuck camera
  await teleport(g, 1);
  await M((m, id) => m.start(id), ID);
  await wait(1500);
  await page.evaluate(() => window.BC.save.flush());
  await boot();
  check(await until((m) => m.runner.running && m.runner.step?.type !== 'cutscene', null, 10000), `after a reload the mission resumes after the scene (${await M((m) => m.runner.step?.type)})`);
  s = await state();
  check(!s.active && !s.body && !s.blocked && !s.camDirector, 'no cutscene camera, bars or blocked controls after the reload');
  await shot('cutscene-resumed');
  await quit();
};
