const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  console.log(await page.evaluate(() => {
    const g = window.__game; g.testMode = true; const L = g.busLine, d0 = L.buses[0], bus = d0.v;
    for (let t = 0; t < 25 * 60; t++) { if (t % 30 === 0) { const a = L.at(d0.s - 25, [0, 0]); g.player.body.position.set(g.world.localX(a[0]), 1.0, g.world.localZ(a[1])); } g.frame(1 / 60); g.input.endFrame(); if (d0.dwell > 2 && bus.doorOpen > 0.95) break; }
    bus.interpolate(1); bus.update(0, 1);
    return 'dwell ' + d0.dwell.toFixed(1) + ' door ' + bus.doorOpen.toFixed(2);
  }));
  const cam = async (name, ox, oy, oz, day) => {
    await page.evaluate(([ox, oy, oz, day]) => {
      const g = window.__game, v = g.busLine.buses[0].v, T = window.__dbg.THREE, c = g.camera;
      const off = new T.Vector3(ox, oy, oz).applyQuaternion(v.renderQuat); c.position.copy(v.renderPos).add(off); c.lookAt(v.renderPos.x, v.renderPos.y + 0.6, v.renderPos.z); c.updateMatrixWorld();
      g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position);
      g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.signs.visT = 0; g.signs.update(0); g.cityGrass.update(); g.plots.veg.update(); g.lifeT = 0; g.lifeTick(0.3);
      if (day) { g.world.hemi.intensity = 2.2; }
      if (g.vm2) g.vm2.root.visible = false; document.getElementById('hud').classList.add('hidden'); g.render();
    }, [ox, oy, oz, day]);
    await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 88 });
  };
  await cam('bus1', 7, 2.6, -11, 0);
  await cam('bus2', -6, 3.5, 12, 0);
  await browser.close();
})();
