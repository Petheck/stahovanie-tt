const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const out = {};
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    const B = { mx: -3799.5, mz: 911 };
    let L0 = null; for (const L of g.city.lines) { if (L.cls !== 5 || !(L.flags & 1) || L.pts.length !== 4) continue; const p = L.pts; const mx = (p[0] + p[2]) / 2, mz = (p[1] + p[3]) / 2; if (Math.abs(mx - B.mx) < 2 && Math.abs(mz - B.mz) < 2) L0 = L; }
    const p = L0.pts, len = Math.hypot(p[2] - p[0], p[3] - p[1]), ux = (p[2] - p[0]) / len, uz = (p[3] - p[1]) / len, nx = -uz, nz = ux, mx = (p[0] + p[2]) / 2, mz = (p[1] + p[3]) / 2;
    const car = g.vehicles.find((v) => v.type === 'car' && v.variant === 'sedan' && !v.traffic && !v.parked);
    g.enterVehicle(car);
    out.ys = {};
    for (const o of [-2, 0, 2, 4.8, 9, -4.8]) { car.body.position.set(g.world.localX(mx + nx * o), 1.0, g.world.localZ(mz + nz * o)); car.body.quaternion.setFromEuler(0, Math.atan2(ux, uz), 0); car.body.velocity.set(0, 0, 0); car.body.angularVelocity.set(0, 0, 0); car.body.wakeUp(); step(90); out.ys[o] = car.body.position.y.toFixed(3) + (car.body.sleepState ? 'S' : ''); }
    car.body.position.set(g.world.localX(mx + nx * 4.8), 1.0, g.world.localZ(mz + nz * 4.8)); car.body.wakeUp(); step(90);
    out.wheels = car.vehicle.wheelInfos.map((w) => ({ c: w.isInContact, kind: w.raycastResult.body && w.raycastResult.body.userData && w.raycastResult.body.userData.kind, hy: w.raycastResult.hitPointWorld.y.toFixed(3), sl: w.suspensionLength.toFixed(3) }));
    out.kerbs = g.kerbs.count;
    // najbližšie kerb telesá
    const kb = g.kerbs.pool.filter((b) => b.position.y > -100).map((b) => [Math.hypot(b.position.x - car.body.position.x, b.position.z - car.body.position.z), b.position.y, b.shapes[0].halfExtents.y, b.collisionFilterGroup, b.collisionFilterMask]).sort((a, b) => a[0] - b[0]).slice(0, 3);
    out.near = kb.map((k) => k.map((v) => +v.toFixed(3)));
    out.vehMask = [car.body.collisionFilterGroup, car.body.collisionFilterMask];
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
