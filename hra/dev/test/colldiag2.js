const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, city = g.city, RC = window.__dbg.ROAD_CLS;
    const st = {}; let tot = 0, bridgeLen = {};
    for (const L of city.lines) {
      if (!(L.flags & 2)) continue; const c = RC[L.cls]; if (!c || c.m === 'water' || c.m === 'zebra' || c.m === 'rail') continue;
      const p = L.pts, hw = c.w / 2 + 0.15;
      for (let k = 0; k < p.length - 2; k += 2) {
        const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, len = Math.hypot(dx, dz); if (len < 0.5) continue;
        bridgeLen[L.cls] = (bridgeLen[L.cls] || 0) + len;
        const ux = dx / len, uz = dz / len, m = Math.max(1, Math.ceil(len / 8));
        for (let j = 0; j < m; j++) { const f = (j + 0.5) / m, cx = x1 + dx * f, cz = z1 + dz * f; for (const sg of [-1, 1]) { tot++;
          const x = cx - uz * hw * sg, z = cz + ux * hw * sg; const r = city.nearestRoad(x, z, 12, 1, 30); if (!r) continue; const L2 = city.lines[r.li];
          if (r.d < RC[L2.cls].w / 2 - 0.05) { const key = L.cls + '>' + L2.cls + ((L2.flags & 2) ? 'B' : '') + (L2 === L ? 'self' : ''); st[key] = (st[key] || 0) + 1; } } }
      }
    }
    return JSON.stringify({ tot, st, bridgeLen });
  }));
  await browser.close();
})();
