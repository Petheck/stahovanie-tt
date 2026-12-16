// cena vytvorenia objektov za behu (autá, chodci, svetlá áut)
const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  console.log(await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const out = {};
    const T = (n, f) => { const t = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); f(i); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return t.map((v) => v.toFixed(1)).join(','); };
    const S = window.__dbg.PDATA.spawn, Car = window.__dbg.Car;
    const cars = [];
    out.newCar = T(6, (i) => { const c = new Car(S[0] + 30 + i * 8, S[1] + 40, 0, false, 'sedan', i); g.vehicles.push(c); cars.push(c); });
    out.lightRig = T(6, (i) => { cars[i].update(1 / 60, 1); });
    out.update2 = T(6, (i) => { cars[i].update(1 / 60, 1); });
    out.carRemove = T(6, (i) => { cars[i].remove(); });
    const civ = g.civilians[0], CivP = civ.constructor;
    out.newCiv = T(6, (i) => { new CivP([S[0] + 20, S[1] + 20 + i, S[0] + 30, S[1] + 20 + i], 0.5); });
    const nc = g.civilians.slice(-6);
    out.civAnim1 = T(6, (i) => { nc[i].animate(1 / 60, 1); });
    out.civAnim2 = T(6, (i) => { nc[i].animate(1 / 60, 1); });
    out.civMgr = T(5, () => { g.civMgr.spawn(); });
    out.traffic = T(5, () => { g.trafficMgr.spawn(); });
    out.parked = T(5, () => { g.parkedMgr.spawn(); });
    out.grassMask = T(4, (i) => { g.cityGrass.drawMask(S[0] + i * 40, S[1]); });
    out.wanted = T(3, () => { g.wanted.update(1 / 60); });
    out.minimap = T(5, () => { g.minimap.draw(); });
    out.hud = T(5, () => { g.hud.update(1 / 60); });
    out.lifeTick = T(5, () => { g.lifeT = 0; g.lifeTick(0.3); });
    out.cityUpd = T(5, () => { g.city.visT = 0; g.city.update(0.3); });
    out.plotsUpd = T(5, () => { g.plots.visT = 0; g.plots.update(0.3); });
    out.infraUpd = T(5, () => { g.infra.visT = 0; g.infra.update(0.3); });
    out.vegUpd = T(5, () => { g.plots.veg.update(); });
    out.matWorld = T(5, () => { g.scene.updateMatrixWorld(); });
    let n = 0; g.scene.traverse(() => n++); out.objects = n;
    return JSON.stringify(out, null, 1);
  }));
  await browser.close();
})();
