const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 60000 });
  const S = await page.evaluate(() => window.__dbg.PDATA.spawn);
  const shot = async (name, setup) => {
    await page.evaluate(`(() => { const g = window.__game; g.testMode = true; ${setup}; const S = window.__dbg.PDATA.spawn;
      for (let i = 0; i < 40; i++) { g.frame(1/60); g.input.endFrame(); }
      g.setTime(g.timeH, true);
      g.camera.position.set(g.world.localX(S[0] + 26), 3.2, g.world.localZ(S[1] - 30)); g.camera.lookAt(g.world.localX(S[0] - 20), 4, g.world.localZ(S[1] + 30)); g.camera.updateProjectionMatrix();
      g.world.update(g.camera.position, g.camera.position, 0.016); g.city.visT = 0; g.city.update(0); g.lifeT = 0; g.lifeTick(0.016); document.getElementById('hud').classList.add('hidden'); g.render(); })()`);
    await page.screenshot({ path: OUT + name + '.png' });
  };
  await shot('w_noon', "g.setWeather('clear', true, true); g.setTime(13, true)");
  await shot('w_sunset', "g.setTime(20.1, true)");
  await shot('w_rain', "g.setWeather('rain', true, true); g.wx.wet = 1; g.setTime(15, true)");
  await shot('w_rainnight', "g.setTime(22.5, true)");
  await shot('w_fog', "g.setWeather('fog', true, true); g.wx.wet = 0.4; g.setTime(8, true)");
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n'));
  await browser.close();
})();
