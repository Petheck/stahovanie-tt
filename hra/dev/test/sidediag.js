const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 800, h: 450 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game, city = g.city, RC = window.__dbg.ROAD_CLS;
    const bins = {}, binsW = {}; let tot = 0, par = 0, lenTot = 0, lenPar = 0;
    for (const L of city.lines) {
      if (L.cls !== 9 && L.cls !== 10 && L.cls !== 11) continue; const p = L.pts;
      for (let k = 0; k < p.length - 2; k += 2) {
        const x1 = p[k], z1 = p[k + 1], dx = p[k + 2] - x1, dz = p[k + 3] - z1, len = Math.hypot(dx, dz); if (len < 1) continue;
        for (let t = 2; t < len; t += 4) {
          tot++; lenTot += 4; const x = x1 + dx * t / len, z = z1 + dz * t / len;
          const r = city.nearestRoad(x, z, 7, 2, 20); if (!r) continue; const R = city.lines[r.li], q = R.pts, s = r.seg * 2;
          const rx = q[s + 2] - q[s], rz = q[s + 3] - q[s + 1], rl = Math.hypot(rx, rz) || 1, cos = Math.abs((rx * dx + rz * dz) / (rl * len));
          if (cos < 0.94) continue; par++; lenPar += 4;
          const gap = r.d - RC[R.cls].w / 2 - RC[L.cls].w / 2; const b = Math.round(gap * 2) / 2; const key = (R.flags & 1 ? 'W' : 'n') + L.cls;
          (bins[key] = bins[key] || {})[b] = (bins[key][b] || 0) + 1;
        }
      }
    }
    return JSON.stringify({ tot, par, bins });
  }));
  await browser.close();
})();
