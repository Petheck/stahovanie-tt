const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1, w: 960, h: 540 });
  await page.click((await page.$('#startbtn')) ? '#startbtn' : '#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  for (const [name, hide] of [['shc_on', false], ['shc_off', true]]) {
    await page.evaluate((hide) => {
      const g = window.__game; g.testMode = true; if (!window.__init) { for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); } window.__init = 1;
        // auto hráča a pár áut pri kamere
        const cars = g.vehicles.filter((v) => v.type === 'car' && !v.destroyed).slice(0, 3); cars.forEach((c, i) => { c.body.position.set(g.world.localX(-3606 + i * 6), 1.0, g.world.localZ(1004 + i * 2)); c.body.velocity.set(0, 0, 0); c.body.angularVelocity.set(0, 0, 0); c.body.quaternion.setFromEuler(0, 0.3 * i, 0); });
        for (let i = 0; i < 90; i++) { g.frame(1 / 60); g.input.endFrame(); } for (const v of g.vehicles) { v.interpolate && v.interpolate(1); } }
      const c = g.camera; c.position.set(g.world.localX(-3596), 7, g.world.localZ(996)); c.lookAt(g.world.localX(-3604), 0, g.world.localZ(1006)); c.updateMatrixWorld();
      g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.lifeT = 0; g.lifeTick(0.3);
      g.contactShadows.veh.visible = g.contactShadows.chr.visible = !hide; g.world.hemi.intensity = 2.5; window.__cs = [g.contactShadows.veh.count, g.contactShadows.chr.count];
      if (g.vm2) g.vm2.root.visible = false; document.getElementById('hud').classList.add('hidden'); g.render();
    }, hide);
    await page.screenshot({ path: require('path').join(__dirname, '../out') + '/' + name + '.jpg', type: 'jpeg', quality: 88 });
  }
  await browser.close();
})();
