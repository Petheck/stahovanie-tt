const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open();
  const r = await page.evaluate(() => {
    const g = window.__game; const c = g.city; const out = [];
    c.lines.forEach((L, li) => {
      if (L.cls > 7) return;
      const p = L.pts; let inside = false, near = false;
      for (let k = 0; k < p.length; k += 2) { const x = p[k], z = p[k + 1]; if (x > -900 && x < 900 && z > -600 && z < 600) inside = true; if (x > -900 && x < 900 && z > 400 && z < 700) near = true; }
      if (inside) out.push(L.cls + ' ' + L.name + ' ' + Array.from(p).map((v) => Math.round(v)).join(','));
    });
    return out;
  });
  console.log(r.join('\n'));
  await browser.close();
})();
