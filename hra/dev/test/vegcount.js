const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game, P = g.plots, S = window.__dbg.PDATA.spawn, it = P.veg.items, b = P.bushes, bd = P.beds;
    const cnt = (arr, R) => { let n = 0; for (let i = 0; i < arr.length; i += 4) if (Math.hypot(arr[i] - S[0], arr[i + 1] - S[1]) < R) n++; return n; };
    // vzorka voľného priestoru: koľko bodov mriežky v okolí je na tráve bez rastlín
    const C = g.city; let free = 0, tot = 0;
    for (let x = S[0] - 150; x < S[0] + 150; x += 6) for (let z = S[1] - 150; z < S[1] + 150; z += 6) { tot++; if (C.occupied(x, z, 1)) continue; const rd = C.nearestRoad(x, z, 12, 1, 10); if (rd && rd.d < 6) continue; let near = false; for (let i = 0; i < it.length && !near; i += 4) if (Math.abs(it[i] - x) < 6 && Math.abs(it[i + 1] - z) < 6) near = true; for (let i = 0; i < b.length && !near; i += 4) if (Math.abs(b[i] - x) < 4 && Math.abs(b[i + 1] - z) < 4) near = true; if (!near) free++; }
    return { trees150: cnt(it, 150), bushes150: cnt(b, 150), beds150: cnt(bd, 150), trees300: cnt(it, 300), emptyLawnPts: free, tot };
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
