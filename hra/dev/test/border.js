const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game, B = g.playBorder, p = g.player; g.testMode = true;
    const step = (n) => { for (let i = 0; i < n; i++) { g.frame(1 / 60); g.input.endFrame(); } };
    // bod na hranici neďaleko spawnu
    const S = window.__dbg.PDATA.spawn; const q = B.nearest(S[0], S[1]);
    const out = {};
    p.body.position.set(g.world.localX(q.x + q.nx * 6), 1, g.world.localZ(q.z + q.nz * 6)); p.body.velocity.set(0, 0, 0); p.syncPrev();
    out.before = B.inside(q.x + q.nx * 6, q.z + q.nz * 6);
    step(3);
    out.afterFoot = B.inside(g.world.absX(p.body.position.x), g.world.absZ(p.body.position.z));
    // auto
    const car = g.vehicles.find((v) => v.type === 'car');
    if (car) { g.enterVehicle(car); car.body.position.set(g.world.localX(q.x - q.nx * 2), 1.2, g.world.localZ(q.z - q.nz * 2)); car.body.velocity.set(q.nx * 20, 0, q.nz * 20); step(90);
      out.carInside = B.inside(g.world.absX(car.body.position.x), g.world.absZ(car.body.position.z)); out.carDist = B.nearest(g.world.absX(car.body.position.x), g.world.absZ(car.body.position.z)).d.toFixed(1); g.exitVehicle(false); step(5); }
    const heli = g.vehicles.find((v) => v.type === 'heli');
    if (heli) { g.enterVehicle(heli); heli.body.position.set(g.world.localX(q.x + q.nx * 30), 60, g.world.localZ(q.z + q.nz * 30)); step(2); out.heliOutsideAllowed = !B.inside(g.world.absX(heli.body.position.x), g.world.absZ(heli.body.position.z)); g.exitVehicle(false); }
    // pohľad na stenu
    p.body.position.set(g.world.localX(q.x - q.nx * 12), 1, g.world.localZ(q.z - q.nz * 12)); p.syncPrev(); step(2);
    g.camera.position.set(g.world.localX(q.x - q.nx * 14), 1.8, g.world.localZ(q.z - q.nz * 14)); g.camera.lookAt(g.world.localX(q.x), 2, g.world.localZ(q.z)); g.camera.updateProjectionMatrix();
    B.U.uP.value.copy(g.camera.position); document.getElementById('hud').classList.add('hidden'); g.render();
    return out;
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: require('path').join(__dirname, '../out') + '/border.jpg', type: 'jpeg', quality: 80 });
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n').slice(0, 800));
  await browser.close();
})();
