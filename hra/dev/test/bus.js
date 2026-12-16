const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => { const L = window.__game.busLine; return JSON.stringify({ ok: L.ok, total: Math.round(L.total), uturns: L.uturns || 0, stops: L.stops.map((s) => s.name + '@' + s.s.toFixed(0)), buses: L.buses.length }); }));
  const sim = (sec, until) => page.evaluate(([sec, until]) => {
    const g = window.__game; g.testMode = true; const L = g.busLine, d0 = L.buses[0], bus = d0.v; let maxSp = 0, gears = new Set();
    for (let t = 0; t < sec * 60; t++) {
      if (t % 30 === 0) { const a = L.at(d0.s - 25, [0, 0]); g.player.body.position.set(g.world.localX(a[0]), 1.0, g.world.localZ(a[1])); g.player.body.velocity.set(0, 0, 0); }
      g.frame(1 / 60); g.input.endFrame(); maxSp = Math.max(maxSp, bus.body.velocity.length()); gears.add(bus.gear);
      if (until === 'door' && d0.dwell > 2 && bus.doorOpen > 0.95) break;
    }
    return JSON.stringify({ s: d0.s.toFixed(0), kmh: (bus.body.velocity.length() * 3.6).toFixed(0), maxKmh: (maxSp * 3.6).toFixed(0), gears: [...gears], dwell: (d0.dwell || 0).toFixed(1), door: bus.doorOpen.toFixed(2), next: d0.nextStop.name, last: L.lastStop || '', stuck: d0.stuck.toFixed(1), blocked: d0.blockedBy ? 1 : 0, hp: bus.health.toFixed(0) });
  }, [sec, until]);
  console.log('A', await sim(20, 'door'));
  await page.evaluate(() => { const g = window.__game, v = g.busLine.buses[0].v, q = v.renderQuat, c = g.camera; const off = new (window.__dbg.THREE.Vector3)(8, 3.2, -10).applyQuaternion(q); c.position.copy(v.renderPos).add(off); c.lookAt(v.renderPos.x, v.renderPos.y + 0.3, v.renderPos.z); c.updateMatrixWorld(); g.world.update(c.position, c.position, 0.016); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.signs.visT = 0; g.signs.update(0); g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3); g.world.hemi.intensity = 2.0; document.getElementById('hud').classList.add('hidden'); g.vm2 && (g.vm2.root.visible = false); g.render(); });
  await page.screenshot({ path: OUT + 'bus_stop.jpg', type: 'jpeg', quality: 85 });
  if (!process.env.FULL) {} else for (let i = 0; i < 3; i++) console.log('B', await sim(8));
  const hj = await page.evaluate(() => {
    const g = window.__game, d0 = g.busLine.buses[0], v = d0.v; const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    document.getElementById('hud').classList.remove('hidden');
    v.body.velocity.set(0, 0, 0);
    const q = v.bodyQuat(new (window.__dbg.THREE.Quaternion)()), p = new (window.__dbg.THREE.Vector3)(2.4, 0, -4.9).applyQuaternion(q).add(v.body.position);
    g.player.body.position.set(p.x, 1.0, p.z); g.player.body.velocity.set(0, 0, 0); step(5);
    const civ0 = g.civilians.length, nv = g.nearestVehicle();
    if (nv !== v) return JSON.stringify({ err: 'nearest not bus', nv: nv && nv.name });
    const pax = v.paxCount; g.enterVehicle(v); step(30);
    const fleeing = g.civilians.filter((c) => c.state === 'flee').length;
    const press = (code, on) => { if (on) g.input.keys.add(code); else g.input.keys.delete(code); };
    press('KeyW', true); let t = 0; while (v.body.velocity.length() * 3.6 < 50 && t < 30) { step(1); t += 1 / 60; } press('KeyW', false);
    const gear = v.gear;
    press('KeyS', true); const p0 = v.body.position.clone(); let tb = 0; while (v.body.velocity.length() > 0.5 && tb < 15) { step(1); tb += 1 / 60; } press('KeyS', false);
    return JSON.stringify({ inBus: g.player.inVehicle === v, paxBefore: pax, civSpawned: g.civilians.length - civ0, fleeing, stars: g.wanted.stars, t0to50: t.toFixed(1), gearAt50: gear, brake50: v.body.position.distanceTo(p0).toFixed(1) + 'm', busesLeft: g.busLine.buses.length });
  });
  console.log('hijack', hj);
  await page.evaluate(() => { const g = window.__game; g.cameraRig.update && 0; g.render(); });
  await page.screenshot({ path: OUT + 'bus_drive.jpg', type: 'jpeg', quality: 85 });
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR')).join('\n').slice(0, 1500));
  await browser.close();
})();
