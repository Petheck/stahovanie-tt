const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 1920, h: 1080 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; for (let i = 0; i < 120; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const P = window.__dbg.PDATA.poi['Kúpeľný ostrov'], C = window.__dbg.PDATA.poi['Centrum'];
    const px = C[0] - 520, pz = C[1] - 380;
    g.camera.position.set(g.world.localX(px), 190, g.world.localZ(pz)); g.camera.lookAt(g.world.localX(P[0] + 200), 0, g.world.localZ(P[1] + 100)); g.camera.fov = 55; g.camera.updateProjectionMatrix();
    g.world.update(g.camera.position, g.camera.position, 0.016); g.focusPos.copy(g.camera.position);
    g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3);
    document.getElementById('hud').classList.add('hidden'); g.render();
  });
  await page.screenshot({ path: require('path').join(__dirname, '../out') + '/startbg.jpg', type: 'jpeg', quality: 72 });
  await browser.close();
})();
