const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 90000 });
  const r = await page.evaluate(() => { const g = window.__game; g.testMode = true; g.setWeather('fog', true, true); for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const f = g.scene.fog; const mats = []; g.scene.traverse((o) => { if (o.isMesh && o.material && o.material.fog === false) mats.push(o.name || o.material.type); });
    return { w: g.weather, wx: g.wx.fog, fm: g.fogMul, near: f.near, far: f.far, type: f.constructor.name, nofog: mats.slice(0, 10), col: f.color.getHexString() }; });
  console.log(JSON.stringify(r));
  await browser.close();
})();
