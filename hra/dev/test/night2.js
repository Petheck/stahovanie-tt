const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  await page.evaluate(() => { const g = window.__game; g.testMode = true; for (let i = 0; i < 240; i++) { g.frame(1 / 60); g.input.endFrame(); } });
  const cam = async (name, px, py, pz, tx, ty, tz) => {
    await page.evaluate(([px, py, pz, tx, ty, tz]) => {
      const g = window.__game;
      for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.camera.position.set(g.world.localX(px), py, g.world.localZ(pz)); g.camera.lookAt(g.world.localX(tx), ty, g.world.localZ(tz)); g.camera.updateProjectionMatrix();
      g.world.update(g.camera.position, g.camera.position, 0.016); g.focusPos.copy(g.camera.position);
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3); g.weatherTick(0.016);
      document.getElementById('hud').classList.add('hidden'); g.render();
    }, [px, py, pz, tx, ty, tz]);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 85 });
  };
  const D = await page.evaluate(() => { const g = window.__game, S = window.__dbg.PDATA.spawn; const cars = g.vehicles.filter((v) => v.traffic && v.driver && !v.destroyed).map((v) => [g.world.absX(v.body.position.x), g.world.absZ(v.body.position.z)]); return { S, cars: cars.slice(0, 5), n: cars.length, lamps: g.lampLights.length }; });
  console.log(JSON.stringify(D));
  const S = D.S;
  await cam('n1_street', S[0] + 2, 1.7, S[1] + 2, S[0] - 60, 3, S[1] - 40);
  if (D.cars[0]) { const c = D.cars[0]; await cam('n2_traffic', c[0] + 14, 3, c[1] + 10, c[0], 0.8, c[1]); }
  if (D.cars[1]) { const c = D.cars[1]; await cam('n3_traffic2', c[0] - 12, 6, c[1] - 12, c[0], 0.5, c[1]); }
  await cam('n5_facade', S[0] - 20, 2.0, S[1] + 40, S[0] - 60, 6, S[1] + 10);
  console.log(await page.evaluate(() => 'facade instances ' + window.__game.facade.n));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR_parallel')).join('\n').slice(0, 1500));
  await browser.close();
})();
