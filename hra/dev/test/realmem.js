const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => execSync("ps -eo rss,args | grep -i chrom | grep -v grep | awk '/type=renderer/ {s+=$1} END {print int(s/1024)}'").toString().trim();
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const P = (process.env.POS || '-4237,1197').split(',').map(Number);
  await page.evaluate((P) => { const g = window.__game; g.player.body.position.set(g.world.localX(P[0]), 1.0, g.world.localZ(P[1])); g.player.body.velocity.set(0, 0, 0); }, P);
  const out = [];
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(10000); out.push(rss() + '@' + (await page.evaluate(() => window.__game.time.toFixed(0) + 's/' + window.__game.fps.toFixed(1) + 'fps'))); }
  console.log((process.env.HTML ? 'OLD ' : 'NEW ') + 'real-time R ' + out.join(' → '));
  await browser.close();
})();
