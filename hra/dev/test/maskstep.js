const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 240000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, S = window.__dbg.PDATA.spawn, G = g.cityGrass, out = [];
    for (const [dx, dz] of [[0, 0], [300, -200], [900, 200]]) {
      const j = G.maskJob(S[0] + dx, S[1] + dz), st = []; let r;
      do { const t0 = performance.now(); r = j.next(); st.push((performance.now() - t0).toFixed(1)); } while (!r.done);
      out.push(st.join(' '));
    }
    return out.join('\n') + '\nmaskS=' + G.maskS;
  }));
  await browser.close();
})();
