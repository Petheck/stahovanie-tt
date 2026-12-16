const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => execSync("ps -eo rss,args | grep -i chrom | grep -v grep | awk '/type=renderer/ {s+=$1} END {print int(s/1024)}'").toString().trim() + 'MB';
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  const cdp = await page.context().newCDPSession(page);
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await cdp.send('HeapProfiler.collectGarbage');
  await new Promise((r) => setTimeout(r, 3000));
  const hu = await cdp.send('Runtime.getHeapUsage');
  console.log('jsUsed', Math.round(hu.usedSize / 1e6), 'MB  R', rss());
  await browser.close();
})();
