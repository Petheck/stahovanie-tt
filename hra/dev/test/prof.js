const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 60000 });
  const res = {};
  for (const p of ['low', 'medium', 'high', 'ultra']) {
    res[p] = await page.evaluate((p) => {
      const g = window.__game; g.testMode = true; g.applyProfile(p, true); const S = window.__dbg.PDATA.spawn;
      for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.camera.position.set(g.world.localX(S[0] + 26), 3.2, g.world.localZ(S[1] - 30)); g.camera.lookAt(g.world.localX(S[0] - 20), 4, g.world.localZ(S[1] + 30));
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0);
      const t0 = performance.now(); for (let i = 0; i < 5; i++) g.render(); g.renderer.getContext().finish(); const ms = (performance.now() - t0) / 5;
      const r = g.renderer.info.render; document.getElementById('hud').classList.add('hidden');
      return { calls: r.calls, tris: Math.round(r.triangles / 1000) + 'k', swiftshaderRenderMs: ms.toFixed(0), px: g.renderer.getPixelRatio() };
    }, p);
    await page.screenshot({ path: OUT + 'prof_' + p + '.png' });
  }
  console.log(JSON.stringify(res, null, 1));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
