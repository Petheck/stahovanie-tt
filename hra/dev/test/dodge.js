// uskočenie chodca pred autom: 4 pokusy s rôznymi chodcami, diagnostika (do čoho auto narazilo)
const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  console.log(await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.skipHud = true; const p = g.player;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    step(400); const res = [];
    for (let k = 0; k < 4; k++) {
      const civs = g.civilians.filter((c) => !c.dead && !c.frozen && !c.crossing); const civ = civs[k * 3 % civs.length]; if (!civ) break;
      const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.destroyed && v !== p.inVehicle && (v.parked || v.traffic));
      if (car.traffic) car.traffic.detach();
      const cp = civ.body.position;
      car.body.position.set(cp.x - 30, 1, cp.z); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(14, 0, 0); car.body.angularVelocity.set(0, 0, 0); car.body.wakeUp();
      p.body.position.set(cp.x - 30, 1, cp.z + 3); p.syncPrev(); g.enterVehicle(car);
      const c0 = cp.clone(); let dodged = false, minD = 99, maxV = 0;
      for (let i = 0; i < 120; i++) { g.input.keys.add('KeyW'); step(1); if (civ.dodge > 0) dodged = true; minD = Math.min(minD, car.body.position.distanceTo(civ.body.position)); maxV = Math.max(maxV, car.speed); }
      g.input.keys.delete('KeyW');
      res.push({ dodged, alive: !civ.dead, moved: civ.body.position.distanceTo(c0).toFixed(1), minD: minD.toFixed(1), maxKmh: (maxV * 3.6).toFixed(0), lastHit: car.lastHit, sleep: car.body.sleepState });
      g.exitVehicle(true); step(30);
    }
    return JSON.stringify(res);
  }));
  await browser.close();
})();
