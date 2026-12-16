const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open();
  const r = await page.evaluate(() => {
    const g = window.__game; const { PDATA } = window.__dbg; const c = g.city;
    const out = { poi: PDATA.poi };
    for (const n of ['Winterova', 'Teplická', 'Nitrianska', 'Žilinská cesta', 'Kollárova', 'Hlavná', 'Bratislavská', 'Krajinský most']) {
      const Ls = c.lines.filter((L) => L.name === n); if (!Ls.length) { out[n] = null; continue; }
      let xs = 0, zs = 0, k = 0, mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
      for (const L of Ls) for (let i = 0; i < L.pts.length; i += 2) { xs += L.pts[i]; zs += L.pts[i + 1]; k++; mnx = Math.min(mnx, L.pts[i]); mxx = Math.max(mxx, L.pts[i]); mnz = Math.min(mnz, L.pts[i + 1]); mxz = Math.max(mxz, L.pts[i + 1]); }
      out[n] = { c: [Math.round(xs / k), Math.round(zs / k)], bb: [Math.round(mnx), Math.round(mxx), Math.round(mnz), Math.round(mxz)], cls: Ls[0].cls, n: Ls.length };
    }
    return out;
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
