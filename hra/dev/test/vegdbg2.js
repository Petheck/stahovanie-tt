const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  for (const off of [0, 150]) {
    const r = await page.evaluate((off) => {
      const g = window.__game; g.testMode = true; const S = window.__dbg.PDATA.spawn, V = g.plots.veg;
      g.player.body.position.set(g.world.localX(S[0] + off), 1, g.world.localZ(S[1] + off)); g.player.syncPrev();
      for (let i = 0; i < 20; i++) { g.frame(1 / 60); g.input.endFrame(); }
      g.camera.position.set(g.world.localX(S[0] + 2), 1.7, g.world.localZ(S[1] + 2)); g.camera.lookAt(g.world.localX(S[0] - 16), 3, g.world.localZ(S[1] - 2));
      g.camera.updateProjectionMatrix(); g.focusPos.copy(g.camera.position);
      V.update(); g.plots.visT = 0; g.plots.update(0); g.render();
      const h = V.hi.get('spruce0'); const m = new (window.__dbg.THREE.Matrix4)(); h.bark.getMatrixAt(0, m);
      return { uHiR: window.__dbg.VEG_UNI.uHiR.value, uCam: window.__dbg.VEG_UNI.uCam.value.toArray().map(Math.round), cam: g.camera.position.toArray().map(Math.round), spr: [m.elements[12], m.elements[14]].map(Math.round), grp: g.plots.group.position.toArray().map(Math.round), vis: h.bark.visible, cnt: h.bark.count, parent: !!h.bark.parent };
    }, off);
    console.log(off, JSON.stringify(r));
    await page.screenshot({ path: require('path').join(__dirname, '../out') + '/dbg' + off + '.jpg', type: 'jpeg', quality: 70 });
  }
  await browser.close();
})();
