const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, T = window.__dbg.TERR; g.testMode = true; const out = { terrMs: g.terrMs };
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const t0 = performance.now(); step(120); out.msPerFrame = ((performance.now() - t0) / 120).toFixed(2);
    // hráč na brehu: nájdi bod s h ~ -4 blízko spawnu
    let P = null; for (let x = -3900; x < -3300 && !P; x += 4) for (let z = 1400; z < 1750; z += 2) { const h = T.h(x, z); if (h < -3 && h > -5 && T.h(x, z - 40) > -0.1) { P = [x, z]; break; } }
    out.bankPt = P && P.map((v) => v.toFixed(0)); out.hAt = P && T.h(P[0], P[1]).toFixed(2);
    const pl = g.player; pl.body.position.set(g.world.localX(P[0]), 1.2, g.world.localZ(P[1])); step(3); pl.body.position.set(g.world.localX(P[0]), T.h(P[0], P[1]) + 1.2, g.world.localZ(P[1])); pl.body.velocity.set(0, 0, 0); step(60);
    out.feetTop = pl.feetY.toFixed(2);
    // kráčaj dolu svahom (smer +z)
    g.cameraRig.yaw = Math.PI; g.input.keys.add('KeyW');
    const tr = []; for (let i = 0; i < 8; i++) { step(30); const ax = g.world.absX(pl.body.position.x), az = g.world.absZ(pl.body.position.z); tr.push(az.toFixed(0) + ':' + pl.feetY.toFixed(2) + '/' + T.h(ax, az).toFixed(2)); }
    g.input.keys.delete('KeyW'); out.walkDown = tr.join(' ');
    // raycast nadol
    const V = window.__dbg.THREE.Vector3, a = pl.body.position; const hit = window.__dbg.physRay(new V(a.x, a.y + 5, a.z), new V(a.x, a.y - 20, a.z), window.__dbg.CG.GROUND);
    out.rayY = hit && hit.point.y.toFixed(2);
    // auto na svahu
    const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked);
    car.body.position.set(g.world.localX(P[0] - 30), 1.0, g.world.localZ(P[1] - 40)); car.body.velocity.set(0, 0, 0); car.body.quaternion.setFromEuler(0, Math.PI, 0); g.enterVehicle(car); g.input.keys.add('KeyW'); step(150); g.input.keys.delete('KeyW'); car.body.wakeUp(); step(120);
    { const ax = g.world.absX(car.body.position.x), az = g.world.absZ(car.body.position.z); out.carAt = [ax.toFixed(0), az.toFixed(0), T.h(ax, az).toFixed(2), car.body.position.y.toFixed(2)]; } out.carUp = car.isFlipped();
    return JSON.stringify(out);
  }));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR')).join('\n').slice(0, 1500));
  await browser.close();
})();
