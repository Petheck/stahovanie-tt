const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  await page.evaluate(() => { const g = window.__game; g.testMode = true; const S = window.__dbg.PDATA.spawn;
    g.player.body.position.set(g.world.localX(S[0] + 150), 1, g.world.localZ(S[1] + 150)); g.player.syncPrev();
    for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); }
    document.getElementById('hud').classList.add('hidden'); });
  for (const mode of ['all', 'hi', 'lo']) {
    const r = await page.evaluate((mode) => {
      const g = window.__game, S = window.__dbg.PDATA.spawn, V = g.plots.veg;
      g.camera.position.set(g.world.localX(S[0] + 2), 1.7, g.world.localZ(S[1] + 2)); g.camera.lookAt(g.world.localX(S[0] - 16), 4, g.world.localZ(S[1] - 2));
      g.camera.fov = 60; g.camera.updateProjectionMatrix(); g.focusPos.copy(g.camera.position);
      V.last.set(1e9, 1e9); V.update(); g.plots.visT = 0; g.plots.update(0); g.cityGrass.update();
      for (const t of V.tiles) t.visible = t.visible && mode !== 'hi';
      for (const [, h] of V.hi) { h.bark.visible = h.leaves.visible = mode !== 'lo'; }
      g.render();
      for (const [, h] of V.hi) { h.bark.visible = h.leaves.visible = true; }
      return { hi: [...V.hi.entries()].filter(([k, h]) => h.bark.count).map(([k, h]) => k + ':' + h.bark.count).join(' '), uHiR: window.__dbg.VEG_UNI.uHiR.value, uCam: window.__dbg.VEG_UNI.uCam.value.toArray().map((v) => v.toFixed(1)) };
    }, mode);
    console.log(mode, JSON.stringify(r));
    await page.screenshot({ path: OUT + 'd4_' + mode + '.jpg', type: 'jpeg', quality: 70 });
  }
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall')).join('\n').slice(0, 1500));
  await browser.close();
})();
