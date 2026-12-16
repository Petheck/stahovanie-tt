const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, C = g.colliders, L = C.L; g.testMode = true; const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const out = { n: C.n, ms: g.collMs };
    const S = window.__dbg.PDATA.spawn;
    // najbližšia lampa (hy ~3.25) s voľným priestorom pred ňou
    let best = -1, bd = 1e18;
    for (let i = 0; i < C.n; i++) { if (Math.abs(L[i * 7 + 4] - 3.25) > 0.01) continue; const d = (L[i * 7] - S[0]) ** 2 + (L[i * 7 + 1] - S[1]) ** 2; if (d < bd && !g.city.occupied(L[i * 7] - 14, L[i * 7 + 1], 2)) { bd = d; best = i; } }
    const lx = L[best * 7], lz = L[best * 7 + 1];
    const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked);
    g.enterVehicle(car);
    car.body.position.set(g.world.localX(lx - 16), 1.0, g.world.localZ(lz)); car.body.quaternion.setFromEuler(0, -Math.PI / 2, 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); step(20);
    out.poolUsed = C.count;
    const hp0 = car.health; let minD = 1e9, maxV = 0;
    // pomalý náraz (~11 km/h): lampa sa nezlomí, auto zastaví
    for (let t = 0; t < 240; t++) { if (t < 200 && minD > 2.6) car.body.velocity.x = 4.2; step(1); const ax = g.world.absX(car.body.position.x), az = g.world.absZ(car.body.position.z); minD = Math.min(minD, Math.hypot(ax - lx, az - lz)); maxV = Math.max(maxV, car.body.velocity.length()); }
    const ax = g.world.absX(car.body.position.x);
    out.lamp = { last: car.lastHit, broken: !!C.dead[best], minDist: minD.toFixed(2), passedThrough: ax > lx + 2, maxKmh: (maxV * 3.6).toFixed(0), damage: (hp0 - car.health).toFixed(0) };
    g.exitVehicle(false); step(10);
    // chodec do lavičky/koša
    let bi = -1; bd = 1e18;
    for (let i = 0; i < C.n; i++) { if (Math.abs(L[i * 7 + 3] - 0.9) > 0.01 || Math.abs(L[i * 7 + 4] - 0.42) > 0.01) continue; const d = (L[i * 7] - S[0]) ** 2 + (L[i * 7 + 1] - S[1]) ** 2; if (d < bd) { bd = d; bi = i; } }
    if (bi >= 0) {
      const bx = L[bi * 7], bz = L[bi * 7 + 1], ang = L[bi * 7 + 2], nx = Math.sin(ang), nz = Math.cos(ang); // lokálna os z
      const pl = g.player; pl.body.position.set(g.world.localX(bx + nx * 3), 1.0 + L[bi * 7 + 6] - 0.42, g.world.localZ(bz + nz * 3)); pl.body.velocity.set(0, 0, 0);
      g.cameraRig.yaw = Math.atan2(nx, nz); step(20); g.input.keys.add('KeyW'); let md = 1e9; for (let t = 0; t < 150; t++) { step(1); md = Math.min(md, Math.hypot(g.world.absX(pl.body.position.x) - bx, g.world.absZ(pl.body.position.z) - bz)); } g.input.keys.delete('KeyW');
      out.bench = { minDist: md.toFixed(2), feetY: pl.feetY.toFixed(2) };
    }
    return JSON.stringify(out);
  }));
  await browser.close();
})();
