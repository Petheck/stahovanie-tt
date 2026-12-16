const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.skipHud = true; const { Car, TrafficDriver } = window.__dbg;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const S = g.signals, city = g.city, out = [];
    const tm = g.trafficMgr; tm.target = 0;
    let tried = 0;
    for (const [key, ap] of S.map) {
      const L = city.lines[ap.li]; if (L.cls > 4) continue;
      const p = L.pts, n = p.length / 2; let len = 0; for (let k = 0; k < n - 1; k++) len += Math.hypot(p[k * 2 + 2] - p[k * 2], p[k * 2 + 3] - p[k * 2 + 1]);
      if (len < 90 || n > 6) continue;
      // začiatok 70 m pred uzlom
      const dir = ap.end ? 1 : -1, j0 = ap.end ? 0 : n - 1, j1 = ap.end ? 1 : n - 2;
      const x = p[j0 * 2], z = p[j0 * 2 + 1], hx = p[j1 * 2] - x, hz = p[j1 * 2 + 1] - z;
      // teleport hráča blízko (fyzika budov), počkaj
      g.player.body.position.set(g.world.localX(x + 20), 1, g.world.localZ(z + 20)); g.player.syncPrev(); step(10);
      const car = new Car(x, z, Math.atan2(-hx, -hz), false, 'sedan', 3); g.vehicles.push(car);
      const td = new TrafficDriver(car, tm.net, ap.li, dir, ap.end ? 1 : n - 2); tm.list.push(td);
      // vynúť červenú pre jeho skupinu
      const ctl = ap.ctl; const cyc = (t) => ((g.time + ctl.off) % 32);
      ctl.off = ((ap.grp === 0 ? 20 : 4) - g.time % 32 + 64) % 32; // fáza červenej pre túto skupinu
      let minD = 1e9, stopped = null;
      for (let i = 0; i < 600; i++) {
        step(1);
        const st = S.at(ap.li, ap.end).state;
        const cp = car.body.position, dN = Math.hypot(g.world.absX(cp.x) - ap.x, g.world.absZ(cp.z) - ap.z);
        if (st === 'r') minD = Math.min(minD, dN);
        if (st === 'r' && car.speed < 0.3 && dN < 30 && !stopped) stopped = dN.toFixed(1);
        if (st === 'g' && stopped) break;
      }
      const after = Math.hypot(g.world.absX(car.body.position.x) - ap.x, g.world.absZ(car.body.position.z) - ap.z);
      step(240);
      const moved = Math.hypot(g.world.absX(car.body.position.x) - ap.x, g.world.absZ(car.body.position.z) - ap.z);
      out.push({ stoppedAt: stopped, minDistOnRed: minD.toFixed(1), afterGreenMovedFrom: after.toFixed(0), now: moved.toFixed(0) });
      car.remove(); td.dead = true;
      if (++tried >= 3) break;
    }
    return out;
  });
  console.log(JSON.stringify(r));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
