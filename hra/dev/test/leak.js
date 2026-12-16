const { open } = require('./run.js');
const { execSync } = require('child_process');
const rss = () => execSync("ps -eo rss,args | grep chrome-headless | grep -v grep | awk '{s+=$1} END {print int(s/1024)}'").toString().trim() + 'MB';
(async () => {
  const { browser, page } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => { const g = window.__game; g.testMode = true; g.god = true; g.wanted.disabled = true; });
  console.log('start', rss());
  const mode = process.argv[2];
  for (let k = 0; k < 4; k++) {
    await page.evaluate((mode) => {
      const g = window.__game, p = g.player;
      for (let i = 0; i < 1200; i++) {
        if (mode === 'boom' && i % 60 === 0) g.explode(new p.renderPos.constructor(p.body.position.x + 20, 1, p.body.position.z - 30), { radius: 8, damage: 50, impulse: 1000, size: 1.4 });
        if (mode === 'shoot' && i % 6 === 0) g.audio.shot(p.renderPos, 'rifle');
        if (mode === 'hud') { g.hud.update(1 / 60); }
        if (mode === 'frameonly') { g.time += 1 / 60; g.physics.step(1 / 60); continue; }
        g.frame(1 / 60); g.input.endFrame();
      }
    }, mode);
    console.log(mode, k, rss());
  }
  await browser.close();
})();
