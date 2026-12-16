const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => { const L = window.__game.busLine; return JSON.stringify({ why: L.why, removed: L.removed, ok: L.ok, total: L.total, uturns: L.uturns || 0, stops: (L.stops || []).map((s) => s.name + '@' + s.s.toFixed(0)) }); }));
  for (let chunk = 0; chunk < 2; chunk++) {
    const r = await page.evaluate(() => {
      const g = window.__game; g.testMode = true; const d0 = g.busLine.buses[0], bus = d0.v, out = [];
      const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
      for (let t = 0; t < 20 * 60; t++) {
        if (t % 30 === 0) { const a = g.busLine.at(d0.s - 25, [0, 0]); g.player.body.position.set(g.world.localX(a[0]), 1.0, g.world.localZ(a[1])); g.player.body.velocity.set(0, 0, 0); }
        step(1);
        if (t % 90 === 0) out.push(`s=${d0.s.toFixed(0)} kmh=${(bus.body.velocity.length() * 3.6).toFixed(0)} y=${bus.body.position.y.toFixed(2)} g=${bus.gear} ` + JSON.stringify(d0.dbg || {}) + (d0.dwell > 0 ? ' DWELL' : '') + (d0.blockedBy ? ' BY:' + (d0.blockedBy.civ ? 'civ' : d0.blockedBy === g.player ? 'player' : d0.blockedBy.isVehicle ? (d0.blockedBy.name + (d0.blockedBy.parked ? '-parked' : '')) : 'x') + ' d=' + (d0.blockedBy.body ? d0.blockedBy.body.position.distanceTo(bus.body.position).toFixed(1) : '') : '') + (d0.depart > 0 ? ' DEP' : ''));
      }
      return out;
    });
    console.log(r.join('\n'));
  }
  await browser.close();
})();
