const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const g = window.__game; const { PDATA } = window.__dbg; const C = PDATA.poi['Centrum'];
    const c = g.city;
    const named = c.lines.filter((L) => L.name).length;
    let nearest = 1e9, nm = '';
    for (const L of c.lines) { if (!L.name) continue; const p = L.pts; for (let k = 0; k < p.length; k += 2) { const d = Math.hypot(p[k] - C[0], p[k + 1] - C[1]); if (d < nearest) { nearest = d; nm = L.name + ' cls' + L.cls; } } }
    const samples = []; for (let i = 0; i < 8; i++) { const L = c.lines[i * 700]; samples.push(L.cls + ':' + L.name + ':' + L.pts.length); }
    return { named, nearest, nm, at: c.streetAt(C[0], C[1]), names: PDATA.names.slice(0, 15), samples, el: document.getElementById('street').outerHTML };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
