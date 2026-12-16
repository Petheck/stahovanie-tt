const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => execSync("ps -eo rss,args | grep -i chrom | grep -v grep | awk '/type=renderer/ {s+=$1} END {print int(s/1024)}'").toString().trim() + 'MB';
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  const cdp = await page.context().newCDPSession(page);
  console.log('loaded R', rss());
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await cdp.send('HeapProfiler.collectGarbage');
  console.log('started R', rss(), 'js', Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6));
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => { const g = window.__game; g.testMode = true; for (let t = 0; t < 120; t++) { g.frame(1 / 60); g.input.endFrame(); } });
    console.log('t', i, 'R', rss(), 'js', Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6), await page.evaluate(() => window.__game.physics.bodies.length));
  }
  await browser.close();
})();
