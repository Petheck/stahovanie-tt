const { open } = require('./run.js');
(async () => {
  const { browser, page, errors } = await open();
  await page.click('#start'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.__game; g.testMode = true; g.god = true;
    const p = g.player; p.body.position.set(g.world.localX(200), 1, g.world.localZ(650)); p.syncPrev(); g.wanted.setLevel(5);
  });
  for (let m = 0; m < parseInt(process.argv[2] || '4'); m++) {
    const r = await page.evaluate(() => {
      const g = window.__game, p = g.player;
      for (let s = 0; s < 60; s++) {
        for (let i = 0; i < 60; i++) { g.frame(1 / 60); g.input.endFrame(); g.wanted.lastSeen = g.time; if (g.wanted.stars < 5) g.wanted.setLevel(5); }
        if (s % 3 === 0) g.explode(new p.renderPos.constructor(p.body.position.x + Math.random() * 60 - 30, 1, p.body.position.z - 40), { radius: 8, damage: 200, impulse: 30000, team: 'player', owner: p, size: 1.4 });
        // občas zničiť AI jednotky (nové vlny)
        if (s % 10 === 0) for (const u of g.wanted.units) if (!u.v.destroyed && Math.random() < 0.5) u.v.damage(99999, p, 'player');
      }
      g.renderer.render(g.scene, g.camera);
      const mi = g.renderer.info.memory;
      return `t=${g.time.toFixed(0)} veh=${g.vehicles.length} bodies=${g.physics.bodies.length} scene=${g.scene.children.length} geo=${mi.geometries} tex=${mi.textures} heap=${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)}MB chars=${g.characters.length}`;
    });
    console.log(r);
  }
  console.log(errors.filter((e) => !e.includes('GPU stall')).slice(0, 5).join('\n'));
  await browser.close();
})();
