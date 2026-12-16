const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.skipHud = true; const { THREE } = window.__dbg;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    step(300);
    const p = g.player, civ = g.civilians.find((c) => !c.dead && !c.frozen && !c.crossing);
    const car = g.parkedMgr.list[0]; const cp = civ.body.position.clone();
    p.body.position.set(cp.x - 40, 1, cp.z); p.syncPrev(); g.enterVehicle(car);
    car.body.position.set(cp.x - 40, 1, cp.z); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(14, 0, 0); car.body.angularVelocity.set(0, 0, 0);
    const log = [];
    for (let i = 0; i < 150; i++) {
      g.input.keys.add('KeyW'); step(1);
      if (i % 10 === 0) { const f = car.forward(new THREE.Vector3()), rx = civ.body.position.x - car.body.position.x, rz = civ.body.position.z - car.body.position.z; log.push([i, car.speed.toFixed(1), (rx * f.x + rz * f.z).toFixed(1), (rx * f.z - rz * f.x).toFixed(1), (civ.dodge || 0).toFixed(2), civ.state, civ.dead]); }
    }
    return log;
  });
  console.log(JSON.stringify(r));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
