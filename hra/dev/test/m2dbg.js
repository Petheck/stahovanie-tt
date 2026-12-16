const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 90000 });
  const r = await page.evaluate(() => {
    const C = window.__game.city, out = [];
    for (let i = 0; i < C.n; i++) if (C.cls[i] === 5) { const rg = C.rings(i); out.push([i, C.bw[i].toFixed(1), C.bd[i].toFixed(1), C.polyArea(rg).toFixed(0), (C.polyArea(rg) / (C.bw[i] * C.bd[i])).toFixed(2), rg[0].length / 2, C.grp[i], C.tower.has(i)]); }
    return out;
  });
  console.log(r.map((x) => x.join(' ')).join('\n'));
  await browser.close();
})();
