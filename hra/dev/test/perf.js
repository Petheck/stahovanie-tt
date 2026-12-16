const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log((process.env.INIT || 'default') + ' ' + await page.evaluate(() => { const g = window.__game; g.testMode = true; for (let t = 0; t < 120; t++) { g.frame(1 / 60); g.input.endFrame(); }
    const W = g.physics; let tp = 0; const st = W.step.bind(W); W.step = (...a) => { const t0 = performance.now(); const r = st(...a); tp += performance.now() - t0; return r; };
    const t0 = performance.now(); for (let t = 0; t < 300; t++) { g.frame(1 / 60); g.input.endFrame(); } const tt = performance.now() - t0;
    return 'frame ' + (tt / 300).toFixed(2) + 'ms physics ' + (tp / 300).toFixed(2) + 'ms bodies ' + W.bodies.length; }));
  await browser.close();
})();
