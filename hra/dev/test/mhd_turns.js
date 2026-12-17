const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#startbtn', { timeout: 120000 }); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 300000 });
  console.log(await page.evaluate(() => {
    const M = window.__game.mhd, out = [];
    for (const L of M.lines) { const R = L.route, list = []; for (let s = 0; s < R.total; s += 4) { const t = R.turn(s, s + 16); if (t > 1.9) { const a = R.at(s + 8, [0, 0]); list.push(Math.round(s) + '@' + Math.round(a[0]) + ',' + Math.round(a[1]) + ' ' + (t * 57.3).toFixed(0) + '°'); s += 16; } } out.push(L.num + ': ' + list.join(' | ')); }
    return out.join('\n');
  }));
  await browser.close();
})();
