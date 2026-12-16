const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  console.log(JSON.stringify(await page.evaluate(() => window.__game.plots.plantStats)));
  await browser.close();
})();
