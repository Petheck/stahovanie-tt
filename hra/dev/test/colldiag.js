const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1, w: 800, h: 450 }); setTimeout(()=>{console.log('ERR', errors.slice(0,8).join('\n'));}, 150000);
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, C = g.colliders, L = C.L, city = g.city, RC = window.__dbg.ROAD_CLS || ROAD_CLS;
    const byKind = {}; const ex = [];
    for (let i = 0; i < C.n; i++) {
      const x = L[i * 7], z = L[i * 7 + 1], hx = L[i * 7 + 3], hy = L[i * 7 + 4], hz = L[i * 7 + 5];
      const r = city.nearestRoad(x, z, 8, 1, 30); if (!r) continue;
      const w = RC[city.lines[r.li].cls].w / 2, rad = Math.min(hx, hz);
      const pen = w - (r.d - rad);
      const key = hx.toFixed(2) + 'x' + hy.toFixed(2);
      if (pen > 0.02) { byKind[key] = (byKind[key] || 0) + 1; if (ex.length < 6) ex.push([x.toFixed(1), z.toFixed(1), key, city.lines[r.li].cls, pen.toFixed(2)]); }
    }
    return JSON.stringify({ n: C.n, byKind, ex });
  }));
  await browser.close();
})();
