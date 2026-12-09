// tools/missions-check part B2 (Roadmap 4 M2): the new step types in the real game (headless
// browser, called by tools/missions-check.js after part B). Plays a race against AI rickshaws,
// catches the phone snatcher, takes the Curzon Hall photo with the 📷 button, triggers the
// mission-area warning, wrecks the gang cars, and photographs each (missions-<name>.png).

/**
 * @param {object} h  helpers from missions-check.js: page, check, shot, wait, ev, M, until,
 *                    shown, textOf, giverAt, targetAt, teleport, outcome
 */
module.exports = async function browserM2(h) {
  const { page, check, shot, wait, ev, M, until, shown, textOf, giverAt, targetAt, teleport, outcome } = h;
  const BN = /[ঀ-৿]/;
  const missionCars = () => page.evaluate(() => window.BC.fleet.vehicles.filter((v) => v.tags.mission && !v.removed).map((v) => ({ id: v.id, type: v.type, x: v.x, z: v.z, state: v.state })));
  const closeResult = async () => { if (await shown('#mission-result')) await page.click('#mission-result [data-act="close"]'); await wait(300); };
  const waitResult = () => page.waitForSelector('#mission-result:not([hidden])', { timeout: 15000 }).catch(() => {});
  const leaveCar = async () => { await ev('vehicle:forceExit'); await wait(900); };
  const moveCar = (p) => page.evaluate((q) => { const v = window.BC.player.vehicle; if (v) { v.x = q.x; v.z = q.z; v.speed = 0; v.vx = v.vz = 0; } }, p);

  // Every mission open + no cooldowns, then the big map with all the start pins.
  await page.evaluate(() => {
    const L = {};
    for (let i = 0; i < 8; i++) L[`m2-${i}`] = { best: 3 };
    window.BC.save.data.lessons = L;
    window.BC.save.data.missions.lastAt = {};
    window.BC.events.emit('lesson:completed', { id: 'm2-0', correct: 3, total: 3, earned: 0 });
  });
  await wait(400);
  const pins = await M((m) => m.givers.list.filter((g) => !g.locked).length);
  check(pins === (await M((m) => m.missions.length)), `every start ring open after studying (${pins})`);
  await ev('map:open');
  await wait(800);
  await shot('map-all-pins');
  await page.keyboard.press('Escape');
  await wait(300);

  // ---- race: Old Dhaka, two AI rickshaws
  const lal = await giverAt('side.race.oldDhaka1');
  await teleport(lal, 1);
  check(await M((m) => m.start('side.race.oldDhaka1')), 'race started');
  await ev('vehicle:arrive', { type: 'motorbike', x: lal.x, z: lal.z + 4, heading: Math.PI });
  check(await until((m) => m.runner.step?.type === 'driveTo', null, 8000), 'on a motorbike → ride to the start line');
  await moveCar(await targetAt());
  check(await until((m) => m.runner.step?.type === 'race', null, 8000), 'at the start line → race');
  await wait(1500);
  const rivals = await missionCars();
  check(rivals.length === 2 && rivals.every((v) => v.type === 'rickshaw'), `2 rival rickshaws (${rivals.map((v) => v.type).join(', ')})`);
  check(/চেকপয়েন্ট/.test(await textOf('.mission-obj')), `race objective: ${await textOf('.mission-obj')}`);
  await shot('race');
  await wait(1500);
  const moved = await missionCars();
  check(moved.some((v) => { const r0 = rivals.find((r) => r.id === v.id); return r0 && Math.hypot(v.x - r0.x, v.z - r0.z) > 1; }), 'the rivals are racing (they moved)');
  for (let i = 0; i < 3 && (await M((m) => m.runner.running)); i++) { await moveCar(await targetAt()); await wait(700); }
  await waitResult();
  check((await outcome()) === 'passed', 'race won → MISSION PASSED');
  check((await missionCars()).length === 0, 'rival rickshaws gone after the race');
  await closeResult();
  await leaveCar();

  // ---- chase: the phone snatcher on a motorbike
  const sh = await giverAt('side.chase.snatcher1');
  await teleport(sh, 1);
  check(await M((m) => m.start('side.chase.snatcher1')), 'chase started');
  await ev('vehicle:arrive', { type: 'sedan', x: sh.x, z: sh.z + 4, heading: 0 });
  check(await until((m) => m.runner.step?.type === 'chase', null, 8000), 'in a car → catch the snatcher');
  await wait(1500);
  const bike = (await missionCars())[0];
  check(!!bike && bike.type === 'motorbike', 'the snatcher\'s motorbike is on the road');
  check(await M((m) => m.runner.active?.targetMoving === true), 'the marker follows the bike');
  await shot('chase');
  for (let i = 0; i < 40 && (await M((m) => m.runner.running)); i++) {
    const b = (await missionCars())[0];
    if (b) await moveCar({ x: b.x + 4, z: b.z });
    await wait(150);
  }
  await waitResult();
  check((await outcome()) === 'passed', 'stayed next to the bike → caught, MISSION PASSED');
  await closeResult();
  await leaveCar();

  // ---- photo: Curzon Hall for the campus magazine
  const cz = await giverAt('side.photo.curzon1');
  await teleport(cz, 1);
  check(await M((m) => m.start('side.photo.curzon1')), 'photo mission started');
  const spot = await targetAt();
  const subject = await page.evaluate(() => { const s = window.BC.world.landmarks.sites.find((x) => x.id === 'curzon-hall'); return s ? { x: s.cx, z: s.cz } : null; });
  check(!!subject, 'Curzon Hall landmark found');
  await ev('player:teleport', { x: spot.x, z: spot.z, heading: Math.atan2(subject.x - spot.x, subject.z - spot.z) });
  await wait(600);
  check(await shown('.mission-act') && /📷/.test(await textOf('.mission-obj')), `📷 button + objective: ${await textOf('.mission-obj')}`);
  await shot('photo');
  await page.dispatchEvent('.mission-act', 'pointerdown');
  await waitResult();
  check((await outcome()) === 'passed', 'photo taken → MISSION PASSED');
  await closeResult();

  // ---- mission area: walk away from the fuchka delivery route
  const tsc = await giverAt('side.delivery.fuchka1');
  await teleport(tsc, 1);
  check(await M((m) => m.start('side.delivery.fuchka1')), 'fuchka delivery started');
  await teleport({ x: tsc.x + 900, z: tsc.z - 900 });
  await wait(800);
  check(await page.evaluate(() => document.querySelector('.mission-bar').classList.contains('warn')) && BN.test(await textOf('.mission-obj')), `area warning: ${await textOf('.mission-obj')}`);
  await shot('area-warning');
  await M((m) => { m.runner.active.outside = m.runner.mission.area.warnSec - 0.2; });
  await waitResult();
  check((await outcome()) === 'failed' && /এলাকা/.test(await textOf('.mission-reason')), `stayed away → failed: ${await textOf('.mission-reason')}`);
  await closeResult();

  // ---- takedown: the fake guide-book gang's two cars
  const dl = await giverAt('side.takedown.gang1');
  await teleport(dl, 1);
  check(await M((m) => m.start('side.takedown.gang1')), 'takedown started');
  await wait(1500);
  const gang = await missionCars();
  check(gang.length === 2 && gang.every((v) => v.type === 'suv'), `2 gang SUVs (${gang.length})`);
  if (gang[0]) await teleport({ x: gang[0].x + 8, z: gang[0].z });
  await wait(500);
  await shot('takedown');
  check(/গ্যাং/.test(await textOf('.mission-obj')), `takedown objective: ${await textOf('.mission-obj')}`);
  await page.evaluate((ids) => { for (const v of window.BC.fleet.vehicles) if (ids.includes(v.id)) window.BC.fleet.damage(v, 1e6); }, gang.map((v) => v.id));
  await waitResult();
  check((await outcome()) === 'passed', 'both gang cars wrecked → MISSION PASSED');
  await closeResult();
  await ev('wanted:clear');
};
