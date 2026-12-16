const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 60000 });
  for (const [n, on] of [['ao_on', true], ['ao_off', false]]) {
    await page.evaluate((on) => {
      const g = window.__game; g.testMode = true; g.applyProfile('ultra', true); g.gtaoPass.enabled = true; g.gtaoPass.output = 0; g.gtaoPass.enabled = on; g.gtaoPass.blendIntensity = 1; const S = window.__dbg.PDATA.spawn;
      for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.camera.position.set(g.world.localX(S[0] + 6), 2.2, g.world.localZ(S[1] - 12)); g.camera.lookAt(g.world.localX(S[0] - 10), 1.5, g.world.localZ(S[1] + 6));
      document.getElementById('hud').classList.add('hidden'); g.render();
    }, on);
    await page.screenshot({ path: OUT + n + '.png' });
  }
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
