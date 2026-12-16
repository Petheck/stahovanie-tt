const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => execSync("ps -eo rss,args | grep -i chrom | grep -v grep | awk '/type=renderer/ {s+=$1} END {print int(s/1024)}'").toString().trim();
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const P = (process.env.POS || '').split(',').map(Number);
  await page.evaluate(([o, np]) => { window.__onlyRender = !!o; if (np) window.__game.settings.post = false; }, [process.env.ONLYR || '', process.env.NOPOST || '']);
  const out = [];
  for (let i = 0; i < 4; i++) {
    out.push(await page.evaluate((P) => { const g = window.__game; g.testMode = true;
      for (let t = 0; t < 300; t++) {
        if (t % 30 === 0) { g.player.body.position.set(g.world.localX(P[0]), 1.0, g.world.localZ(P[1])); g.player.body.velocity.set(0, 0, 0); }
        if (!window.__onlyRender) { g.frame(1 / 60); g.input.endFrame(); } if (t % 20 === 0) g.render();
      }
      const m = g.renderer.info.memory; return m.geometries + 'g/' + m.textures + 't';
    }, P) + ':' + rss());
  }
  console.log((process.env.HTML ? 'OLD ' : 'NEW ') + (process.env.ONLYR ? 'onlyRender ' : '') + (process.env.NOPOST ? 'noPost ' : '') + process.env.POS + ' R ' + out.join(' → '));
  await browser.close();
})();
