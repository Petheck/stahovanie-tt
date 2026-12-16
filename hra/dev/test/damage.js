const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.THREE; g.testMode = true; const step = (n, keys = []) => { for (const k of keys) g.input.keys.add(k); for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const k of keys) g.input.keys.delete(k); };
    step(600);
    const out = {};
    // 1) streľba do auta v premávke: koľko výstrelov po výbuch, stav dymu
    const tc = g.vehicles.find((v) => v.traffic && !v.destroyed && !v.isBus);
    if (tc) { let shots = 0; while (!tc.destroyed && shots < 80) { tc.damage(34, g.player, 'player'); shots++; if (shots === 8) out.hpAfter8 = (tc.health / tc.maxHealth).toFixed(2); step(2); } out.shotsUntilBoom = shots; out.burnStarted = tc.burnTimer; out.driverKilled = !!tc.deadDriver || !tc.traffic; out.stars = g.wanted.stars; }
    // 2) náraz do stromu
    const V = g.plots.veg; const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked && !v.destroyed);
    g.enterVehicle(car); step(5); V.physTick(); V.pLast = null;
    const ax = g.world.absX(car.body.position.x), az = g.world.absZ(car.body.position.z);
    // najbližší strom s telesom
    V.pLast = null; V.physTick(); const tb = V.bodies.find((b) => b.userData.treeIdx >= 0);
    out.treeBodies = V.bodies.filter((b) => b.userData.treeIdx >= 0).length;
    if (tb) {
      const tx = tb.position.x, tz = tb.position.z;
      car.body.position.set(tx - 25, 1.0, tz); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(16, 0, 0); car.body.angularVelocity.set(0, 0, 0);
      const vtx0 = car.root.children.filter((m) => m.isMesh).map((m) => m.geometry.attributes.position.array[0]).join(',');
      step(150, ['KeyW']);
      out.broken = V.broken ? V.broken.size : 0; out.falling = V.falling ? V.falling.length : 0;
      const vtx1 = car.root.children.filter((m) => m.isMesh).map((m) => m.geometry.attributes.position.array[0]).join(',');
      let moved = 0; car.root.children.forEach((m) => { if (m.isMesh && m.geometry.attributes.position.needsUpdate !== undefined) {} });
      out.dentApplied = car.dentQ !== undefined; out.carHp = (car.health / car.maxHealth).toFixed(2); out.v = (car.body.velocity.length() * 3.6).toFixed(0);
    }
    return out;
  });
  console.log(JSON.stringify(r));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR_parallel')).join('\n').slice(0, 1500));
  await browser.close();
})();
