const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => { const L = window.__game.busLine; const st = L.stops.map((s) => { const a = L.at(s.s, [0, 0]); return [Math.round(a[0]), Math.round(a[1])]; }); return JSON.stringify({ uturnAt: L.uturnAt, stops: st, n: L.n }); }));
  await browser.close();
})();
