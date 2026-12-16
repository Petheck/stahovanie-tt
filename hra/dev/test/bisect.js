const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  await page.evaluate((l) => { window.__LIST = l; }, process.env.LIST || 'top');
  const n = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; for (let i = 0; i < 10; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const c = g.camera; c.position.set(g.world.localX(-4150), 14, g.world.localZ(1480)); c.lookAt(g.world.localX(-4230), -4, g.world.localZ(1640)); c.updateMatrixWorld();
    g.world.update(c.position, c.position, 0.016); g.focusPos.copy(c.position); g.city.visT = 0; g.city.update(0); g.plots.visT = 0; g.plots.update(0); g.infra.visT = 0; g.infra.update(0); g.lifeT = 0; g.lifeTick(0.3); g.terrVisT = 0; g.terrTick();
    if (g.vm2) g.vm2.root.visible = false; document.getElementById('hud').classList.add('hidden');
    window.__cands = window.__LIST === 'base' ? g.base.group.children.filter((o) => o.visible && !o.isInstancedMesh || o.visible && o.count < 5000) : g.scene.children;
    return window.__cands.length;
  });
  const names = [];
  for (let i = -1; i < n; i++) {
    const nm = await page.evaluate((i) => { const g = window.__game, C = window.__cands; C.forEach((o, k) => { if (o.userData.__v === undefined) o.userData.__v = o.visible; o.visible = k === i ? false : o.userData.__v; }); g.render(); const o = C[i]; return i < 0 ? 'none' : (o.type + ':' + (o.material ? o.material.type + '/' + (o.material.color ? o.material.color.getHexString() : '') : o.children.length + 'ch') + (o.isInstancedMesh ? '[I' + o.count + ']' : '')); }, i);
    await page.screenshot({ path: require('path').join(__dirname, '../out') + '/bis/' + (i + 1) + '.png', clip: { x: 327, y: 288, width: 60, height: 60 } });
    names.push(nm); require('fs').writeFileSync(require('path').join(__dirname, '../out') + '/bis/names.json', JSON.stringify(names));
  }
  require('fs').writeFileSync(require('path').join(__dirname, '../out') + '/bis/names.json', JSON.stringify(names));
  await browser.close();
})();
