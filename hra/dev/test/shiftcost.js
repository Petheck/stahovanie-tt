const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  console.log(await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const out = {};
    const T = (n, f) => { const t = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); f(i); t.push(performance.now() - t0); } return t.map((v) => v.toFixed(1)).join(','); };
    for (let i = 0; i < 30; i++) { g.frame(1 / 60); g.input.endFrame(); }
    out.shift = T(4, (i) => { g.shiftOrigin(i % 2 ? -150 : 150, 0); });
    out.frameAfterShift = T(3, () => { g.frame(1 / 60); g.input.endFrame(); });
    const S = window.__dbg.PDATA.spawn, CivP = g.civilians[0].constructor;
    out.newCivPooled = T(8, (i) => { new CivP([S[0] + 20, S[1] + 20 + i, S[0] + 30, S[1] + 20 + i], 0.5); });
    out.civMgrUpdate = T(6, () => { g.civMgr.t = 0; g.civMgr.update(1 / 60); });
    out.rebuildDecor = T(3, (i) => { g.world._rebuildDecor(Math.floor(g.world.absX(0) / 120) + i, Math.floor(g.world.absZ(0) / 120)); });
    out.setTime = T(3, () => { g.setTime(23.5, true); });
    out.facade = T(3, () => { g.facade.update(); });
    return JSON.stringify(out, null, 1);
  }));
  await browser.close();
})();
