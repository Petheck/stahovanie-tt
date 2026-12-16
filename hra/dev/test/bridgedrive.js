const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true;
    const pts = []; for (const l of g.city.lines) if (/Krajinsk/.test(l.name) && (l.flags & 2)) for (let i = 0; i < l.pts.length; i += 2) pts.push([l.pts[i], l.pts[i + 1]]);
    pts.sort((u, v) => u[1] - v[1]); const p = []; for (const q of pts) if (!p.length || Math.hypot(q[0] - p[p.length - 2], q[1] - p[p.length - 1]) > 3) p.push(q[0], q[1]);
    const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked);
    g.enterVehicle(car); const dx = p[2] - p[0], dz = p[3] - p[1];
    car.body.position.set(g.world.localX(p[0]), 1.0, g.world.localZ(p[1])); car.body.quaternion.setFromEuler(0, Math.atan2(-dx, -dz), 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0);
    window.__bd = { p, car, k: 1, tr: [], minY: 9, line: [p[0], p[1], p[p.length - 2], p[p.length - 1], p.length / 2] };
  });
  for (let c = 0; c < 10; c++) {
    const done = await page.evaluate(() => {
      const g = window.__game, T = window.__dbg.TERR, B = window.__bd, p = B.p, n = p.length / 2, car = B.car;
      for (let t = 0; t < 150; t++) {
        const ax = g.world.absX(car.body.position.x), az = g.world.absZ(car.body.position.z);
        while (B.k < n - 1 && Math.hypot(p[B.k * 2] - ax, p[B.k * 2 + 1] - az) < 8) B.k++;
        const tx = p[B.k * 2] - ax, tz = p[B.k * 2 + 1] - az, q = car.body.quaternion, f = new window.__dbg.THREE.Vector3(0, 0, -1).applyQuaternion(new window.__dbg.THREE.Quaternion(q.x, q.y, q.z, q.w));
        const ang = Math.atan2(tx * -f.z + tz * f.x, tx * f.x + tz * f.z);
        g.input.keys.delete('KeyA'); g.input.keys.delete('KeyD'); if (ang > 0.05) g.input.keys.add('KeyD'); else if (ang < -0.05) g.input.keys.add('KeyA');
        if (car.body.velocity.length() * 3.6 < 40) g.input.keys.add('KeyW'); else g.input.keys.delete('KeyW');
        g.frame(1 / 60); g.input.endFrame(); B.minY = Math.min(B.minY, car.body.position.y);
        if (t % 50 === 0) B.tr.push(az.toFixed(0) + ':' + car.body.position.y.toFixed(2) + '/h' + T.h(ax, az).toFixed(1));
        if (B.k >= n - 1 || az > 1712) return true;
      }
      return false;
    });
    if (done) break;
  }
  console.log(await page.evaluate(() => { const g = window.__game, B = window.__bd, car = B.car; return JSON.stringify({ line: B.line, trace: B.tr.join(' '), minY: B.minY.toFixed(2), end: [g.world.absX(car.body.position.x).toFixed(0), g.world.absZ(car.body.position.z).toFixed(0)], flipped: car.isFlipped(), hp: car.health.toFixed(0) }); }));
  await browser.close();
})();
