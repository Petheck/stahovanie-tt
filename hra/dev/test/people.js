const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open({ dpr: 1 });
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 120000 });
  const r = await page.evaluate(() => {
    const g = window.__game; g.testMode = true; for (let i = 0; i < 60 * 25; i++) { g.frame(1 / 60); g.input.endFrame(); }
    const civ = g.civilians.filter((c) => !c.dead), parked = g.parkedMgr.list.length;
    // kamera k najbližšiemu chodcovi
    const p = g.player.body.position; civ.sort((a, b) => a.body.position.distanceTo(p) - b.body.position.distanceTo(p));
    const c = civ[0]; const bb = new (window.__dbg.THREE.Box3)().setFromObject(c.model.root);
    const cp = c.body.position; g.player.wi = 1;
    g.camera.position.set(cp.x + 2.2, 1.6, cp.z + 2.2); g.camera.lookAt(cp.x, 1.0, cp.z); g.camera.updateProjectionMatrix();
    document.getElementById('hud').classList.add('hidden'); g.vm2.root.visible = false; g.lifeT = 0; g.lifeTick(0.3); g.flashOn = true; g.lifeTick(0.016);
    g.flash.position.copy(g.camera.position); g.flash.target.position.copy(cp); g.flash.intensity = 60;
    g.render();
    return { civ: civ.length, parked, h: (bb.max.y - bb.min.y).toFixed(2), feet: (bb.min.y - (cp.y - 0.95)).toFixed(3) };
  });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: require('path').join(__dirname, '../out') + '/people.jpg', type: 'jpeg', quality: 85 });
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR_parallel')).join('\n').slice(0, 800));
  await browser.close();
})();
