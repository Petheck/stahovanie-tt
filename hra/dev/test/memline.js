const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => { try { return execSync("ps -eo rss,args | grep -i chrom | grep -v grep | awk '/type=renderer/ {s+=$1} END {print int(s/1024)}'").toString().trim() + 'MB'; } catch (e) { return '?'; } };
(async () => {
  const { browser, page } = await open({ dpr: 1 }); await page.evaluate(([x, z]) => { window.__X0 = x; window.__Z0 = z; }, [process.env.X0 || '', process.env.Z0 || '']);
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await page.evaluate(() => { const S = window.__dbg.PDATA.spawn; window.__w = { x: +(window.__X0 || S[0]), z: +(window.__Z0 || S[1]) }; });
  for (let i = 0; i < +(process.env.IT || 6); i++) {
    for (let sub = 0; sub < 5; sub++) await page.evaluate(() => {
      const g = window.__game; g.testMode = true;
      for (let t = 0; t < 120; t++) {
        if (t % 30 === 0) { window.__w.x += 5; g.player.body.position.set(g.world.localX(window.__w.x), 1.0, g.world.localZ(window.__w.z)); g.player.body.velocity.set(0, 0, 0); }
        g.frame(1 / 60); g.input.endFrame();
      }
    });
    console.log(i, 'x', (await page.evaluate(() => window.__w.x)).toFixed(0), 'R', rss());
  }
  await browser.close();
})();
